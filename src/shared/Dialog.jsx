import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import './Dialog.css';
import { tx } from '../i18n/index.jsx';

// =========================================================
// JANELA PADRÃO DE PERGUNTA (substitui alert/confirm/prompt)
//   await ask({ title, message, yes, no, danger })  -> true/false
//   await inform({ title, message, ok })            -> (fecha no Ok)
//   await askText({ title, message, value })        -> texto ou null
// Enter = confirma · Esc = cancela · uma janela por vez (fila)
// =========================================================

let queue = [];
let version = 0;
const listeners = new Set();
const emit = () => {
  version += 1;
  listeners.forEach((l) => l());
};

const push = (dialog) =>
  new Promise((resolve) => {
    queue = [...queue, { ...dialog, id: `${Date.now()}_${Math.random()}`, resolve }];
    emit();
  });

const settle = (value) => {
  const [current, ...rest] = queue;
  if (!current) return;
  queue = rest;
  emit();
  current.resolve(value);
};

export const ask = (opts = {}) =>
  push({ kind: 'ask', yes: tx('Sim'), no: tx('Não'), ...(typeof opts === 'string' ? { message: opts } : opts) });

export const inform = (opts = {}) =>
  push({ kind: 'inform', ok: tx('Ok'), ...(typeof opts === 'string' ? { message: opts } : opts) });

export const askText = (opts = {}) => push({ kind: 'text', yes: tx('Ok'), no: tx('Cancelar'), value: '', ...opts });

// Várias opções: await choose({ title, message, options: [{ value, label, hint }] })
// -> value da opção escolhida, ou null se cancelar
export const choose = (opts = {}) => push({ kind: 'choose', no: tx('Cancelar'), options: [], ...opts });

// Senha: await askPassword({ title, message, isNew, check }) -> senha ou null
//   isNew: pede duas vezes e confere a regra (4 a 64 caracteres)
//   check(senha): async true/false — senha errada mantém a janela aberta
export const askPassword = (opts = {}) => push({ kind: 'password', yes: tx('Ok'), no: tx('Cancelar'), ...opts });
let pwSubmit = null; // o Enter da janela de senha

export const isDialogOpen = () => queue.length > 0;

// Teclado: registrado antes de qualquer atalho do programa, para a janela
// "engolir" as teclas enquanto está aberta (nada abre por baixo dela)
let keysInstalled = false;
export function installDialogKeys() {
  if (keysInstalled || typeof window === 'undefined') return;
  keysInstalled = true;
  window.addEventListener(
    'keydown',
    (e) => {
      const current = queue[0];
      if (!current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        settle(current.kind === 'text' || current.kind === 'password' ? null : current.kind === 'inform' ? undefined : false);
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (current.kind === 'password') {
          if (pwSubmit) pwSubmit();
        } else if (current.kind === 'text') {
          const input = document.querySelector('.ui-dialog-input');
          settle(input ? input.value : '');
        } else settle(current.kind === 'inform' ? undefined : true);
        return;
      }
      // Outras teclas só valem dentro do campo de texto da janela
      if (!(e.target && e.target.classList && e.target.classList.contains('ui-dialog-input'))) {
        e.stopImmediatePropagation();
      }
    },
    { capture: true }
  );
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function DialogHost() {
  useSyncExternalStore(subscribe, () => version);
  const current = queue[0];
  const inputRef = useRef(null);
  const yesRef = useRef(null);

  useEffect(() => {
    if (!current) return;
    if (current.kind === 'text') {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (current.kind !== 'password') yesRef.current?.focus(); // senha: o cursor fica na caixinha
  }, [current]);

  if (!current) return null;

  const cancel = () => settle(current.kind === 'text' || current.kind === 'choose' || current.kind === 'password' ? null : current.kind === 'inform' ? undefined : false);
  const confirm = () => settle(current.kind === 'text' ? inputRef.current?.value ?? '' : current.kind === 'inform' ? undefined : true);

  return createPortal(
    <div
      className="ui-dialog-backdrop"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) cancel();
      }}
    >
      <div
        className={`ui-dialog ${current.danger ? 'is-danger' : ''}`}
        role={current.kind === 'inform' ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby="ui-dialog-title"
      >
        {current.icon && (
          <div className="ui-dialog-icon" aria-hidden="true">
            {current.icon}
          </div>
        )}
        <h3 id="ui-dialog-title">{current.title || (current.kind === 'inform' ? tx('Aviso') : tx('Confirmar'))}</h3>
        {current.message && <p className="ui-dialog-message">{current.message}</p>}
        {current.kind === 'text' && (
          <input
            ref={inputRef}
            className="ui-dialog-input"
            defaultValue={current.value}
            placeholder={current.placeholder || ''}
          />
        )}
        {current.kind === 'password' && <PasswordFields key={current.id} dialog={current} yesRef={yesRef} />}
        {current.kind === 'choose' && (
          <div className="ui-dialog-choices">
            {current.options.map((o, i) => (
              <button
                key={o.value}
                ref={i === 0 ? yesRef : undefined}
                type="button"
                className="ui-dialog-choice"
                onClick={() => {
                  // run: roda no próprio clique (ex.: abrir o seletor de arquivos,
                  // que o celular só deixa abrir direto de um toque)
                  if (o.run) o.run();
                  settle(o.value);
                }}
              >
                <b>{o.label}</b>
                {o.hint && <small>{o.hint}</small>}
              </button>
            ))}
          </div>
        )}
        {current.kind !== 'password' && (
        <div className="ui-dialog-actions">
          {current.kind !== 'inform' && (
            <button type="button" className="ui-dialog-btn" onClick={cancel}>
              {current.no}
            </button>
          )}
          {current.kind !== 'choose' && current.kind !== 'password' && (
            <button ref={yesRef} type="button" className={`ui-dialog-btn primary ${current.danger ? 'danger' : ''}`} onClick={confirm}>
              {current.kind === 'inform' ? current.ok : current.yes}
            </button>
          )}
        </div>
        )}
      </div>
    </div>,
    document.body
  );
}

// Campos da janela de senha (com aviso de erro sem fechar a janela)
const PW_OK = /^[^\s\p{C}](?:[^\p{C}]{2,62})[^\s\p{C}]$/u; // igual a PW_RULE (locks.js)
// Segurança: 5 senhas erradas seguidas → espera 30 s para tentar de novo
const pwGuard = { fails: 0, until: 0 };
const pwWait = () => Math.max(0, Math.ceil((pwGuard.until - Date.now()) / 1000));
function PasswordFields({ dialog, yesRef }) {
  const a = useRef(null);
  const b = useRef(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const autoT = useRef(null);
  useEffect(() => () => clearTimeout(autoT.current), []);
  const submit = async () => {
    if (busy) return;
    const v = (a.current && a.current.value) || '';
    if (dialog.isNew) {
      if (!PW_OK.test(v)) return setErr(tx('A senha precisa ter de 4 a 64 caracteres, sem espaço no começo nem no fim.'));
      if (v !== ((b.current && b.current.value) || '')) return setErr(tx('As duas senhas não são iguais.'));
    } else if (!v) return setErr(tx('Digite a senha.'));
    if (dialog.check) {
      if (pwWait()) return setErr(tx('Muitas tentativas erradas. Espere {n} s.', { n: pwWait() }));
      setBusy(true);
      const ok = await dialog.check(v);
      setBusy(false);
      if (ok) pwGuard.fails = 0;
      if (!ok) {
        pwGuard.fails += 1;
        if (pwGuard.fails >= 5) {
          pwGuard.fails = 0;
          pwGuard.until = Date.now() + 30000;
        }
        setErr(pwWait() ? tx('Muitas tentativas erradas. Espere {n} s.', { n: pwWait() }) : tx('Senha errada.'));
        if (a.current) {
          a.current.select();
          a.current.focus();
        }
        return;
      }
    }
    settle(v);
  };
  useEffect(() => {
    pwSubmit = submit;
    return () => {
      if (pwSubmit === submit) pwSubmit = null;
    };
  });
  // já com o cursor na caixinha: é só digitar a senha (sem clicar nela)
  useEffect(() => {
    a.current?.focus();
    const t = setTimeout(() => a.current && document.activeElement !== a.current && a.current.focus(), 60);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      <div className="ui-dialog-pw">
        <input
          ref={a}
          className="ui-dialog-input"
          type={show ? 'text' : 'password'}
          maxLength={64}
          placeholder={dialog.isNew ? tx('Nova senha') : tx('Senha')}
          autoComplete={dialog.isNew ? 'new-password' : 'current-password'}
          onInput={(e) => {
            if (err) setErr('');
            // desbloquear: colou (ou digitou) a senha certa → abre sozinho
            const v = e.currentTarget.value;
            if (!dialog.auto || !dialog.check || dialog.isNew || busy || pwWait() || v.length < 4) return;
            // conferir é lento de propósito: espera a pessoa parar de digitar
            clearTimeout(autoT.current);
            autoT.current = setTimeout(() => {
              if (!a.current || a.current.value !== v) return;
              Promise.resolve(dialog.check(v)).then((ok) => {
                if (ok && a.current && a.current.value === v) {
                  pwGuard.fails = 0;
                  settle(v);
                }
              });
            }, 250);
          }}
        />
        {dialog.isNew && (
          <input
            ref={b}
            className="ui-dialog-input"
            type={show ? 'text' : 'password'}
            maxLength={64}
            placeholder={tx('Repita a senha')}
            autoComplete="new-password"
            onInput={() => err && setErr('')}
          />
        )}
        <label className="ui-dialog-show">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {tx('Mostrar a senha')}
        </label>
        {err && (
          <p className="ui-dialog-error" role="alert">
            {err}
          </p>
        )}
      </div>
      <div className="ui-dialog-actions ui-dialog-pw-actions">
        <button type="button" className="ui-dialog-btn" onClick={() => settle(null)}>
          {dialog.no}
        </button>
        <button ref={yesRef} type="button" className="ui-dialog-btn primary" onClick={submit} disabled={busy}>
          {dialog.yes}
        </button>
      </div>
    </>
  );
}
