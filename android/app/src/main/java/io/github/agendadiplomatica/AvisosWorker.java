package io.github.agendadiplomatica;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Scanner;
import org.json.JSONArray;

/** Com o app fechado: baixa a lista de eventos publicada e avisa o que for novo. */
public class AvisosWorker extends Worker {
    private static final String LISTA = "https://raw.githubusercontent.com/Gustav4k/AgendaDiplomatica/main/eventos.js";

    public AvisosWorker(@NonNull Context contexto, @NonNull WorkerParameters parametros) {
        super(contexto, parametros);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            HttpURLConnection conexao = (HttpURLConnection) new URL(LISTA).openConnection();
            conexao.setConnectTimeout(15000);
            conexao.setReadTimeout(15000);
            try (InputStream entrada = conexao.getInputStream()) {
                String texto = new Scanner(entrada, StandardCharsets.UTF_8.name()).useDelimiter("\\A").next();
                // mesmo recorte do core.js: o array JSON depois de "const EVENTOS"
                int inicio = texto.indexOf('[', texto.indexOf("const EVENTOS"));
                Avisos.conferir(getApplicationContext(), new JSONArray(texto.substring(inicio, texto.lastIndexOf(']') + 1)));
            } finally {
                conexao.disconnect();
            }
            return Result.success();
        } catch (Exception e) {
            android.util.Log.w("Avisos", "não consegui conferir a lista", e);
            return Result.success(); // a próxima rodada tenta de novo
        }
    }
}
