package com.adityasalavi.monthlyplanner;

import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "NativePrint")
public class NativePrintPlugin extends Plugin {
    @PluginMethod
    public void print(PluginCall call) {
        String jobName = call.getString("jobName", "मासिक नियोजन");
        getActivity().runOnUiThread(() -> {
            try {
                PrintManager printManager =
                    (PrintManager) getContext().getSystemService(Context.PRINT_SERVICE);
                WebView webView = bridge.getWebView();

                if (printManager == null || webView == null) {
                    call.reject("मुद्रण सेवा उपलब्ध नाही.");
                    return;
                }

                PrintAttributes attributes = new PrintAttributes.Builder()
                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4.asLandscape())
                    .build();
                printManager.print(
                    jobName,
                    webView.createPrintDocumentAdapter(jobName),
                    attributes
                );
                call.resolve(new JSObject());
            } catch (Exception error) {
                String message = error.getMessage() == null
                    ? "मुद्रण सेवा सुरू करता आली नाही."
                    : error.getMessage();
                call.reject(message, error);
            }
        });
    }
}
