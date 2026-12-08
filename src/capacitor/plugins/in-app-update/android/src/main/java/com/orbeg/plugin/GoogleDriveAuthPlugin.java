package com.orbeg.plugin;

import android.app.Activity;
import android.content.Intent;
import android.content.IntentSender;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/**
 * ☁️ Login do Google no app de celular (só a pasta escondida do app no Drive).
 * Usa a API de autorização do Google Play Services: na 1ª vez mostra a tela
 * "Permitir"; depois devolve a chave de acesso sem mostrar nada (renova sozinho).
 * O app é reconhecido pelo pacote com.orbeg.app + a assinatura do APK
 * (cliente "Android" no Google Cloud). Não precisa de chave secreta.
 */
@CapacitorPlugin(name = "GoogleDriveAuth")
public class GoogleDriveAuthPlugin extends Plugin {

    private static final String TAG = "GoogleDriveAuth";
    private static final String DEFAULT_SCOPE = "https://www.googleapis.com/auth/drive.appdata";

    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;

    @Override
    public void load() {
        super.load();
        // registro direto no "cartório" de resultados da Activity (vale a qualquer momento)
        launcher = getActivity()
            .getActivityResultRegistry()
            .register("orbe-google-drive-auth", new ActivityResultContracts.StartIntentSenderForResult(), this::onConsentResult);
    }

    private AuthorizationClient client() {
        return Identity.getAuthorizationClient(getActivity());
    }

    private AuthorizationRequest request(PluginCall call) {
        String scope = call.getString("scope", DEFAULT_SCOPE);
        return AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(scope))).build();
    }

    /**
     * authorize({ interactive }) → { accessToken }
     * interactive=false: só devolve se já tem permissão (senão erro "needs_consent").
     */
    @PluginMethod
    public void authorize(PluginCall call) {
        final boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Sem tela ativa.");
            return;
        }
        client()
            .authorize(request(call))
            .addOnSuccessListener((AuthorizationResult result) -> {
                if (result.hasResolution()) {
                    if (!interactive) {
                        call.reject("Precisa permitir o acesso ao Google Drive.", "needs_consent");
                        return;
                    }
                    try {
                        IntentSender sender = result.getPendingIntent().getIntentSender();
                        if (pending != null) pending.reject("Login substituído por outro.");
                        pending = call;
                        launcher.launch(new IntentSenderRequest.Builder(sender).build());
                    } catch (Exception e) {
                        pending = null;
                        Log.e(TAG, "Não abriu a tela de permissão", e);
                        call.reject("Não deu para abrir a tela do Google.", e);
                    }
                    return;
                }
                resolveToken(call, result);
            })
            .addOnFailureListener((Exception e) -> {
                Log.e(TAG, "authorize falhou", e);
                String code = e instanceof ApiException ? String.valueOf(((ApiException) e).getStatusCode()) : "error";
                call.reject("O Google recusou o acesso: " + e.getMessage(), code, e);
            });
    }

    private void onConsentResult(ActivityResult res) {
        PluginCall call = pending;
        pending = null;
        if (call == null) return;
        Intent data = res.getData();
        if (res.getResultCode() != Activity.RESULT_OK || data == null) {
            call.reject("Login cancelado.", "canceled");
            return;
        }
        try {
            AuthorizationResult result = client().getAuthorizationResultFromIntent(data);
            resolveToken(call, result);
        } catch (ApiException e) {
            Log.e(TAG, "Permissão não concluída", e);
            call.reject("O login não foi concluído.", String.valueOf(e.getStatusCode()), e);
        }
    }

    private void resolveToken(PluginCall call, AuthorizationResult result) {
        String token = result.getAccessToken();
        if (token == null || token.isEmpty()) {
            call.reject("O Google não devolveu a chave de acesso.");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("accessToken", token);
        call.resolve(ret);
    }
}
