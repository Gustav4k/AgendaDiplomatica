package io.github.agendadiplomatica;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.BridgeActivity;
import java.util.concurrent.TimeUnit;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AvisosPlugin.class);
        super.onCreate(savedInstanceState);
        // tamanho do texto se escolhe na aba Visual; a fonte grande do sistema não soma por cima
        getBridge().getWebView().getSettings().setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        }
        // confere eventos novos a cada 3 horas, mesmo com o app fechado
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("avisos", ExistingPeriodicWorkPolicy.KEEP,
            new PeriodicWorkRequest.Builder(AvisosWorker.class, 3, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build());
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
