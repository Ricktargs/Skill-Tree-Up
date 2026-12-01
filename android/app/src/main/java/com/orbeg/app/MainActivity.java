package com.orbeg.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

// O plugin de atualização (InAppUpdate) é registrado sozinho pelo Capacitor:
// ele vem do pacote @orbeg/in-app-update (src/capacitor/plugins/in-app-update)
// e o "npx cap sync" o coloca na lista de plugins do app.
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // O som da abertura toca sem precisar de toque na tela
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
    }
}
