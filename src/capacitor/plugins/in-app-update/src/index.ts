import { Plugin, WebPlugin } from '@capacitor/core';

export interface InAppUpdatePlugin extends Plugin {
  /**
   * Verifica se há atualização disponível no GitHub Releases
   */
  checkUpdate(): Promise<CheckUpdateResult>;

  /**
   * Baixa o APK em background usando DownloadManager
   * Retorna quando o download inicia (notificação aparece na barra de status)
   */
  downloadAndInstall(): Promise<DownloadResult>;

  /**
   * Tenta instalar APK já baixado (se downloadId conhecido)
   */
  installApk(): Promise<InstallResult>;
}

export interface CheckUpdateResult {
  status: 'available' | 'none' | 'error';
  latestVersion: string;
  currentVersion: string;
  hasAsset: boolean;
  message?: string;
}

export interface DownloadResult {
  status: 'downloading' | 'error';
  downloadId?: number;
  message?: string;
}

export interface InstallResult {
  status: 'installing' | 'error';
  message?: string;
}

// Web implementation (fallback para web/desktop)
export class InAppUpdateWeb extends WebPlugin implements InAppUpdatePlugin {
  async checkUpdate(): Promise<CheckUpdateResult> {
    return { status: 'none', latestVersion: '', currentVersion: '', hasAsset: false };
  }
  async downloadAndInstall(): Promise<DownloadResult> {
    return { status: 'error', message: 'Não disponível na web' };
  }
  async installApk(): Promise<InstallResult> {
    return { status: 'error', message: 'Não disponível na web' };
  }
}