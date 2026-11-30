package com.orbeg.plugin;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.util.Log;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.File;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "InAppUpdate")
public class InAppUpdatePlugin extends Plugin {

    private static final String TAG = "InAppUpdate";
    private static final String GITHUB_API = "https://api.github.com/repos/Ricktargs/Skill-Tree-Up/releases/latest";
    private static final String APK_FILENAME = "ORBE-G-Android.apk";
    private static final String AUTHORITY = "com.orbeg.app.fileprovider";

    private DownloadManager downloadManager;
    private long downloadId = -1;
    private BroadcastReceiver downloadReceiver;
    private PluginCall pendingCall;

    @Override
    public void load() {
        super.load();
        downloadManager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
        registerDownloadReceiver();
    }

    private void registerDownloadReceiver() {
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                if (id == downloadId) {
                    openApkForInstall(context);
                }
            }
        };
        getContext().registerReceiver(downloadReceiver, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE));
    }

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        Executors.newSingleThreadExecutor().execute(() -> {
            try {
                URL url = new URL(GITHUB_API);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);

                if (conn.getResponseCode() != 200) {
                    call.resolve(new JSObject().put("status", "error").put("message", "GitHub API error: " + conn.getResponseCode()));
                    return;
                }

                StringBuilder response = new StringBuilder();
                java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(conn.getInputStream()));
                String line;
                while ((line = reader.readLine()) != null) response.append(line);
                reader.close();

                JSONObject release = new JSONObject(response.toString());
                String latestVersion = release.optString("tag_name", "").replace("v", "");
                String currentVersion = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;

                boolean hasUpdate = isNewer(latestVersion, currentVersion);
                boolean hasAsset = false;

                if (hasUpdate) {
                    // Verifica se o APK existe nos assets
                    org.json.JSONArray assets = release.optJSONArray("assets");
                    if (assets != null) {
                        for (int i = 0; i < assets.length(); i++) {
                            if (APK_FILENAME.equals(assets.getJSONObject(i).optString("name", ""))) {
                                hasAsset = true;
                                break;
                            }
                        }
                    }
                }

                JSObject result = new JSObject();
                result.put("status", hasUpdate && hasAsset ? "available" : "none");
                result.put("latestVersion", latestVersion);
                result.put("currentVersion", currentVersion);
                result.put("hasAsset", hasAsset);
                call.resolve(result);

            } catch (Exception e) {
                Log.e(TAG, "checkUpdate error", e);
                call.resolve(new JSObject().put("status", "error").put("message", e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        pendingCall = call;
        Executors.newSingleThreadExecutor().execute(() -> {
            try {
                // Pega a URL do APK do release mais recente
                URL apiUrl = new URL(GITHUB_API);
                HttpURLConnection conn = (HttpURLConnection) apiUrl.openConnection();
                conn.setRequestProperty("Accept", "application/vnd.github+json");
                conn.setConnectTimeout(10000);
                conn.setReadTimeout(10000);

                if (conn.getResponseCode() != 200) {
                    call.resolve(new JSObject().put("status", "error").put("message", "GitHub API error"));
                    return;
                }

                StringBuilder response = new StringBuilder();
                java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(conn.getInputStream()));
                String line;
                while ((line = reader.readLine()) != null) response.append(line);
                reader.close();

                JSONObject release = new JSONObject(response.toString());
                String downloadUrl = null;
                org.json.JSONArray assets = release.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject asset = assets.getJSONObject(i);
                        if (APK_FILENAME.equals(asset.optString("name", ""))) {
                            downloadUrl = asset.optString("browser_download_url", "");
                            break;
                        }
                    }
                }

                if (downloadUrl == null || downloadUrl.isEmpty()) {
                    call.resolve(new JSObject().put("status", "error").put("message", "APK não encontrado no release"));
                    return;
                }

                // Inicia download via DownloadManager (background, com notificação)
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(downloadUrl))
                        .setTitle("ORBE-G - Atualização")
                        .setDescription("Baixando nova versão...")
                        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, APK_FILENAME)
                        .setMimeType("application/vnd.android.package-archive")
                        .setAllowedOverMetered(true)
                        .setAllowedOverRoaming(true);

                downloadId = downloadManager.enqueue(request);
                call.resolve(new JSObject().put("status", "downloading").put("downloadId", downloadId));

            } catch (Exception e) {
                Log.e(TAG, "downloadAndInstall error", e);
                call.resolve(new JSObject().put("status", "error").put("message", e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        // Instala APK já baixado (se downloadId conhecido)
        Executors.newSingleThreadExecutor().execute(() -> {
            try {
                // Tenta achar o arquivo baixado
                File file = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_FILENAME);
                if (!file.exists()) {
                    // Tenta na pasta Downloads pública
                    file = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), APK_FILENAME);
                }
                if (!file.exists()) {
                    call.resolve(new JSObject().put("status", "error").put("message", "APK não encontrado"));
                    return;
                }
                openApkForInstallFromFile(file);
                call.resolve(new JSObject().put("status", "installing"));
            } catch (Exception e) {
                Log.e(TAG, "installApk error", e);
                call.resolve(new JSObject().put("status", "error").put("message", e.getMessage()));
            }
        });
    }

    private void openApkForInstall(Context context) {
        File file = new File(context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), APK_FILENAME);
        if (!file.exists()) {
            file = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), APK_FILENAME);
        }
        if (file.exists()) {
            openApkForInstallFromFile(file);
        }
    }

    private void openApkForInstallFromFile(File file) {
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) return;

        Uri apkUri;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            apkUri = FileProvider.getUriForFile(activity, AUTHORITY, file);
        } else {
            apkUri = Uri.fromFile(file);
        }

        Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
        intent.setData(apkUri);
        intent.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        intent.putExtra(Intent.EXTRA_INSTALLER_PACKAGE_NAME, activity.getPackageName());
        activity.startActivity(intent);
    }

    private boolean isNewer(String latest, String current) {
        String[] l = latest.split("\\.");
        String[] c = current.split("\\.");
        int max = Math.max(l.length, c.length);
        for (int i = 0; i < max; i++) {
            int lv = i < l.length ? Integer.parseInt(l[i]) : 0;
            int cv = i < c.length ? Integer.parseInt(c[i]) : 0;
            if (lv != cv) return lv > cv;
        }
        return false;
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        if (downloadReceiver != null) {
            try {
                getContext().unregisterReceiver(downloadReceiver);
            } catch (Exception ignored) {}
        }
    }
}