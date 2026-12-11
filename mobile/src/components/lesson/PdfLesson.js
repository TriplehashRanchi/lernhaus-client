import { useEffect, useRef, useState } from "react";
import { Dimensions, Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Text } from "@/components/Text";
import { localCopy } from "@/lib/download";
import { createStyles, useColors } from "@/theme";

// A PDF lesson, shown right on the lesson page like the website's (which shows it in the browser's PDF viewer). Phones
// can't show a PDF in a web view by themselves, so the pages are drawn with PDF.js (Mozilla's PDF reader, loaded from
// a public CDN). The file itself is downloaded by the app and handed to the page directly: it never goes anywhere else.

const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";

const page = (
  colors,
) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=4">
<style>
html,body{margin:0;padding:0;background:${colors.border}}
#pages{padding:8px;display:flex;flex-direction:column;gap:8px}
canvas{display:block;width:100%;height:auto;background:#fff;box-shadow:0 1px 3px ${colors.shadow}}
</style>
<script src="${PDFJS}/pdf.min.js"></script></head><body><div id="pages"></div>
<script>
function send(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
var ready = (async function () {
  // The worker comes from another site, so it is loaded as a local copy.
  var code = await (await fetch("${PDFJS}/pdf.worker.min.js")).text();
  pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
})();
window.show = async function (base64) {
  try {
    await ready;
    var raw = atob(base64), bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    var pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    send({ type: "pages", count: pdf.numPages });
    var box = document.getElementById("pages"), width = box.clientWidth - 16, ratio = window.devicePixelRatio || 1;
    for (var n = 1; n <= pdf.numPages; n++) {
      var p = await pdf.getPage(n);
      var base = p.getViewport({ scale: 1 });
      var view = p.getViewport({ scale: (width / base.width) * ratio });
      var c = document.createElement("canvas");
      c.width = view.width; c.height = view.height;
      box.appendChild(c);
      await p.render({ canvasContext: c.getContext("2d"), viewport: view }).promise;
      if (n === 1) send({ type: "shown" });
    }
  } catch (e) {
    send({ type: "error", message: String(e && e.message || e) });
  }
};
send({ type: "loaded" });
</script></body></html>`;

// The pages in a web view. `data` is the PDF as base64.
function Viewer({ data, style, onError }) {
  const colors = useColors();
  const styles = useStyles();
  const web = useRef(null);
  const [shown, setShown] = useState(false);
  function onMessage(e) {
    let m;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === "loaded")
      web.current?.injectJavaScript(`show(${JSON.stringify(data)});true;`);
    else if (m.type === "shown") setShown(true);
    else if (m.type === "error") onError?.(m.message);
  }
  return (
    <View style={style}>
      <WebView
        ref={web}
        originWhitelist={["*"]}
        source={{ html: page(colors) }}
        onMessage={onMessage}
        style={{ flex: 1, backgroundColor: colors.border }}
        nestedScrollEnabled
        javaScriptEnabled
        setBuiltInZoomControls={false}
      />
      {!shown ? (
        <View style={styles.cover} pointerEvents="none">
          <Text style={styles.coverText}>Opening the PDF…</Text>
        </View>
      ) : null}
    </View>
  );
}

export function PdfLesson({ url, name }) {
  const colors = useColors();
  const styles = useStyles();
  const [data, setData] = useState(null); // the PDF as base64
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const local = await localCopy(url, name || "lesson.pdf");
        const base64 = await FileSystem.readAsStringAsync(local, {
          encoding: FileSystem.EncodingType.Base64,
        });
        if (live) setData(base64);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [url, name]);

  const height = Math.round(Dimensions.get("window").height * 0.62);
  const openOutside = () => WebBrowser.openBrowserAsync(url).catch(() => {});

  if (failed) {
    return (
      <View style={styles.failed}>
        <Ionicons name="document-text-outline" size={28} color={colors.faint} />
        <Text style={styles.failedText}>This PDF could not be shown here.</Text>
        <Pressable
          onPress={openOutside}
          style={styles.outside}
          accessibilityRole="button"
        >
          <Text style={styles.outsideText}>Open in the browser</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View>
      {data ? (
        <Viewer
          data={data}
          style={{ height }}
          onError={() => setFailed(true)}
        />
      ) : (
        <View style={[styles.cover, { position: "relative", height }]}>
          <Text style={styles.coverText}>Opening the PDF…</Text>
        </View>
      )}
      <View style={styles.bar}>
        <Text style={styles.name} numberOfLines={1}>
          {name || "PDF"}
        </Text>
        <Pressable
          onPress={() => setFull(true)}
          disabled={!data}
          style={[styles.fullBtn, !data && { opacity: 0.5 }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Full screen"
        >
          <Ionicons name="expand" size={16} color={colors.brand700} />
          <Text style={styles.fullText}>Full screen</Text>
        </Pressable>
      </View>

      <Modal
        visible={full}
        animationType="slide"
        onRequestClose={() => setFull(false)}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: colors.card }}
          edges={["top", "bottom"]}
        >
          <View style={styles.fullHead}>
            <Text style={styles.fullTitle} numberOfLines={1}>
              {name || "PDF"}
            </Text>
            <Pressable
              onPress={() => setFull(false)}
              hitSlop={8}
              style={styles.close}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          {full && data ? (
            <Viewer
              data={data}
              style={{ flex: 1 }}
              onError={() => setFailed(true)}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  cover: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  coverText: { fontSize: 13.5, color: colors.subtle },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.fill,
  },
  name: { flex: 1, fontSize: 14, fontWeight: "600", color: colors.text },
  fullBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
    backgroundColor: colors.brand50,
  },
  fullText: { fontSize: 13, fontWeight: "600", color: colors.brand700 },
  fullHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    height: 52,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  fullTitle: { flex: 1, fontSize: 16, fontWeight: "600", color: colors.text },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.fill,
  },
  failed: {
    margin: 12,
    marginBottom: 0,
    padding: 20,
    borderRadius: 8,
    backgroundColor: colors.card,
    alignItems: "center",
    gap: 10,
  },
  failedText: { fontSize: 14, color: colors.textMuted, textAlign: "center" },
  outside: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: colors.brand600,
    alignItems: "center",
    justifyContent: "center",
  },
  outsideText: { fontSize: 14.5, fontWeight: "600", color: colors.onBrand },
}));
