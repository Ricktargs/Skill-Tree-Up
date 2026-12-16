// Quadro Digital (Q): com ele aberto, o teclado é só dele — o porteiro
// precisa ser o primeiro a ouvir as teclas, então vem antes de tudo
// 🎮 Videogame: por cima de tudo, ouve as teclas antes até do Quadro
import { installVideogameKeyGate } from './shared/videogamePanel.js'
installVideogameKeyGate()
import { installQuadroKeyGate } from './shared/quadroPanel.js'
installQuadroKeyGate()
// arrastar imagens e textos do PC para qualquer lugar de escrever
import { installDropAnywhere } from './shared/dropAnywhere.js'
installDropAnywhere()
// Primeiro de tudo: descobre se é a primeira vez (antes de qualquer coisa salvar)
import './shared/firstRun.js'
// 🛡️ erros ficam registrados (localStorage orbe-error-log) para dar para investigar depois
import { installErrorLog } from './shared/SafeBoundary.jsx'
installErrorLog()
import { installGlobalUndo } from './atualizacao2_0/GlobalUndo.js'
installGlobalUndo()
import { installDialogKeys } from './shared/Dialog.jsx'
installDialogKeys()
// 📑 copiar bloco de código / citação nos editores
import { installBlockCopy } from './shared/blockCopy.js'
installBlockCopy()
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import ModeRoot from './modes/ModeRoot.jsx'
// Camada responsiva: carregada depois de todo o CSS do app
import './Responsive.css'
// Visual Nanquim (padrão): cores traduzidas + papel, tipografia e formas
import './shared/nanquim.generated.css'
import './shared/nanquim.css'
// Modo claro dos temas Gameficados (cores traduzidas, sem a cara do Nanquim)
import './shared/light.generated.css'
// Árvore e Neurônios seguindo o tema (Nanquim ou Gameficado)
import './shared/modeThemes.css'
// Tema em tudo (janelas soltas, listas suspensas) + nome de emojis/cores
import './shared/themeFixes.css'
// Lobby das Habilidades + quadro de nível do editor
import './shared/lobbyPolish.css'
// Estilo Padrão (limpo): sem os brilhos coloridos do visual de jogo
import './shared/padrao.generated.css'
import './shared/padrao.css'
// Celular: janelas compactas (retrato e paisagem) — sempre por último
import './mobile.css'
// fundo embaçado só nas Configurações (as outras janelas abrem sem desfoque) — sempre por último
import './shared/noBlur.css'
import './shared/brutal.css'
// celular e tablet: barra de baixo única, toques fáceis e sem efeitos pesados — sempre por último
import './shared/touchLayout.css'
// modo claro: degradê suave nas superfícies brancas (todos os temas)
import './shared/lightGradient.css'
import { installNanquimInline } from './shared/nanquimInline.js'
installNanquimInline()
import { LanguageProvider } from './atualizacao2_0/UpIdioma.jsx'
import Splash from './shared/Splash.jsx'
import Onboarding from './shared/Onboarding.jsx'
import { startUpdateWatch } from './shared/updater.js'
import { installTouch } from './shared/touch.js'
installTouch()
// 💎 nos textos vira o desenho do diamante do ORBE-G
import { installGemText } from './shared/gemText.js'
installGemText()
// barra dos modos: some só com janela aberta e visível (sem :has no CSS)
import { installModalWatch } from './shared/modalWatch.js'
installModalWatch()
// 🛡️ avisa se o espaço do navegador acabar (antes as mudanças deixavam de ser salvas em silêncio)
import { installStorageGuard } from './shared/storageGuard.js'
installStorageGuard()
import { installSwatchHints } from './shared/swatchHints.js'
installSwatchHints()
import { installGlobalContextMenu } from './shared/globalContextMenu.js'
installGlobalContextMenu()
// Todas as janelas: arrastar, mudar o tamanho e vir para frente ao clicar
import { installWindowManager } from './shared/windowManager.js'
installWindowManager()
// 📱 celular: todas as janelas fecham pelo mesmo ✕, no centro embaixo
import { installMobileClose } from './shared/mobileClose.js'
installMobileClose()
import UpdatePopup from './shared/UpdatePopup.jsx'
// skins: no npm run dev, __orbeExportSkins() gera public/skins/_originais
if (import.meta.env.DEV) import('./shared/skinsExport.jsx').then((m) => { window.__orbeExportSkins = m.exportOriginalSkins })
startUpdateWatch()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LanguageProvider>
      <ModeRoot />
      <Splash />
      <Onboarding />
      <UpdatePopup />
    </LanguageProvider>
  </StrictMode>,
)