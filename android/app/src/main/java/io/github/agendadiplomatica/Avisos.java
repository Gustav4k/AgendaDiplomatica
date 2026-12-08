package io.github.agendadiplomatica;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;

/** Avisa sobre eventos que ainda não tinham aparecido. Usado pelo app aberto e pela conferência em segundo plano. */
final class Avisos {
    static final String CANAL = "eventos";

    static synchronized void conferir(Context contexto, JSONArray eventos) throws JSONException {
        SharedPreferences guardado = contexto.getSharedPreferences("avisos", Context.MODE_PRIVATE);
        Set<String> antes = guardado.getStringSet("vistos", null);
        Set<String> vistos = new HashSet<>();
        if (antes != null) vistos.addAll(antes);
        List<String> novos = new ArrayList<>();
        for (int i = 0; i < eventos.length(); i++) {
            String id = eventos.getJSONObject(i).getString("id");
            // na primeira vez só anota o que já existe
            if (vistos.add(id) && antes != null) novos.add(eventos.getJSONObject(i).getString("titulo"));
        }
        guardado.edit().putStringSet("vistos", vistos).apply();
        if (novos.isEmpty() || !guardado.getBoolean("ligado", true)) return;
        if (novos.size() == 1) mostrar(contexto, "Novo evento na agenda", novos.get(0));
        else mostrar(contexto, novos.size() + " eventos novos na agenda", String.join(" • ", novos));
    }

    static boolean mostrar(Context contexto, String titulo, String texto) {
        NotificationManagerCompat gerente = NotificationManagerCompat.from(contexto);
        if (!gerente.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            gerente.createNotificationChannel(new NotificationChannel(CANAL, "Eventos novos", NotificationManager.IMPORTANCE_DEFAULT));
        }
        PendingIntent abrir = PendingIntent.getActivity(contexto, 0, new Intent(contexto, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        try {
            gerente.notify(texto.hashCode(), new NotificationCompat.Builder(contexto, CANAL)
                .setSmallIcon(R.drawable.ic_aviso)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
                .setContentIntent(abrir)
                .setAutoCancel(true)
                .build());
            return true;
        } catch (SecurityException semPermissao) {
            return false;
        }
    }
}
