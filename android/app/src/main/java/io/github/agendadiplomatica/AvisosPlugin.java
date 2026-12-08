package io.github.agendadiplomatica;

import android.content.Context;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

@CapacitorPlugin(name = "Avisos")
public class AvisosPlugin extends Plugin {
    @PluginMethod
    public void conferir(PluginCall call) {
        getContext().getSharedPreferences("avisos", Context.MODE_PRIVATE).edit()
            .putBoolean("ligado", call.getBoolean("ligado", true)).apply();
        try {
            if (call.getArray("eventos") != null) Avisos.conferir(getContext(), call.getArray("eventos"));
            call.resolve();
        } catch (JSONException e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void testar(PluginCall call) {
        JSObject resposta = new JSObject();
        resposta.put("ok", Avisos.mostrar(getContext(), "Agenda Diplomática", "As notificações estão funcionando."));
        call.resolve(resposta);
    }
}
