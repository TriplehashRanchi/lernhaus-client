import { useState } from "react";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";

// Shows rich text from the server (it is cleaned on the server before it is sent) at its full height, inside a scrolling
// screen. Links open in the phone's browser instead of inside the text.
const page = (html) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;font-family:-apple-system,Roboto,sans-serif;font-size:16px;line-height:1.6;color:#0f172a;word-wrap:break-word}
img,video,iframe,table{max-width:100%;height:auto}a{color:#d4480f}pre{overflow:auto;background:#f1f5f9;padding:10px;border-radius:8px}
blockquote{margin:0;padding-left:12px;border-left:3px solid #e2e8f0;color:#475569}
</style></head><body><div id="r">${html}</div>
<script>
var r=document.getElementById('r');
function send(){window.ReactNativeWebView.postMessage(String(r.offsetHeight));}
if(window.ResizeObserver){new ResizeObserver(send).observe(r);}
window.addEventListener('load',send);send();
</script></body></html>`;

export function Html({ html }) {
  const [height, setHeight] = useState(1);
  if (!html) return null;
  return (
    <WebView
      originWhitelist={["*"]}
      source={{ html: page(html) }}
      style={{ height, backgroundColor: "transparent" }}
      scrollEnabled={false}
      javaScriptEnabled
      onMessage={(e) => setHeight(Math.max(1, Number(e.nativeEvent.data) || 1))}
      onShouldStartLoadWithRequest={(req) => {
        if (/^https?:|^mailto:/i.test(req.url)) {
          Linking.openURL(req.url).catch(() => {});
          return false;
        }
        return true;
      }}
    />
  );
}
