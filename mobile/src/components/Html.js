import { useState } from "react";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";

// Shows rich text from the server (it is cleaned on the server before it is sent) at its full height, inside a scrolling
// screen. Links open in the phone's browser instead of inside the text.
const page = (html) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;padding:0;overflow:hidden}
#r{display:flow-root}
body{font-family:-apple-system,Roboto,sans-serif;font-size:16px;line-height:1.5;color:#0f172a;word-wrap:break-word}
img,video,iframe,table{max-width:100%;height:auto}a{color:#d4480f}pre{overflow:auto;background:#f1f5f9;padding:10px;border-radius:8px}
p{margin:0 0 .6em}p:empty,p:has(>br:only-child){margin:0;line-height:.5}
ul,ol{margin:.4em 0;padding-left:1.4em}li{margin:.15em 0}li>p{margin:0}
h1,h2,h3,h4{line-height:1.3;margin:.8em 0 .4em}#r>:first-child{margin-top:0}#r>:last-child{margin-bottom:0}
blockquote{margin:0;padding-left:12px;border-left:3px solid #e2e8f0;color:#1e293b}
</style></head><body><div id="r">${html}</div>
<script>
var r=document.getElementById('r'),last=0;
// The height of the text itself (the margins inside it are contained), so it can grow and shrink and nothing is cut off.
function measure(){return Math.ceil(r.getBoundingClientRect().height);}
function send(){var v=measure();if(v!==last){last=v;window.ReactNativeWebView.postMessage(String(v));}}
if(window.ResizeObserver){var o=new ResizeObserver(send);o.observe(r);o.observe(document.body);}
window.addEventListener('load',send);window.addEventListener('resize',send);
document.addEventListener('load',send,true);
send();setInterval(send,400);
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
