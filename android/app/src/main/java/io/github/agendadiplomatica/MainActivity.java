package io.github.agendadiplomatica;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // tamanho do texto se escolhe na aba Visual; a fonte grande do sistema não soma por cima
        getBridge().getWebView().getSettings().setTextZoom(100);
        // botão Voltar: a página fecha a janela ou volta ao Início; sem nada a fechar, sai do app
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                web.evaluateJavascript("!!(window.appVoltar && window.appVoltar())", tratou -> {
                    if (!"true".equals(tratou)) finish();
                });
            }
        });
    }
}
