import { useState } from "react";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";
import { useColors } from "@/theme";

// Shows rich text from the server (it is cleaned on the server before it is sent) at its full height, inside a scrolling
// screen. Links open in the phone's browser instead of inside the text.
// The website's "rich-text" look (globals.css), for text that should read exactly as it does there: 15px, relaxed lines,
// slate-800, an even gap between blocks.
const website = (c) => `
body{font-size:15px;line-height:1.625;color:${c.muted}}
#r p,#r ul,#r ol,#r h1,#r h2,#r h3,#r h4,#r blockquote,#r pre{margin:0}
#r>*+*{margin-top:.75em}
li{margin:0}
h1{font-size:1.5em;font-weight:600;line-height:1.25}h2{font-size:1.25em;font-weight:600;line-height:1.3}h3{font-size:1.1em;font-weight:600;line-height:1.3}
a{color:${c.brand600};text-decoration:underline;text-underline-offset:2px}
code{border-radius:4px;background:${c.fill};padding:.1em .35em;font-size:.9em}pre{background:${c.fill};padding:.75em 1em;border-radius:8px}pre code{background:transparent;padding:0}
blockquote{border-left:3px solid ${c.border};padding-left:1em;color:${c.subtle}}
img{display:block;max-width:100%;height:auto;border-radius:8px}
`;

const page = (html, c, extra = "") => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
html,body{margin:0;padding:0;overflow:hidden}
#r{display:flow-root}
body{font-family:-apple-system,Roboto,sans-serif;font-size:16px;line-height:1.5;color:${c.text};word-wrap:break-word}
img,video,iframe,table{max-width:100%;height:auto}a{color:${c.brand700}}pre{overflow:auto;background:${c.fill};padding:10px;border-radius:8px}
p{margin:0 0 .6em}p:empty,p:has(>br:only-child){margin:0;line-height:.5}
ul,ol{margin:.4em 0;padding-left:1.4em}li{margin:.15em 0}li>p{margin:0}
h1,h2,h3,h4{line-height:1.3;margin:.8em 0 .4em}#r>:first-child{margin-top:0}#r>:last-child{margin-bottom:0}
blockquote{margin:0;padding-left:12px;border-left:3px solid ${c.border};color:${c.muted}}
${extra}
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

// `look="website"` uses the website's text styles instead of the app's. With `maxHeight`, longer text stops at that
// height and scrolls inside.
export function Html({ html, look, maxHeight }) {
  const colors = useColors();
  const [height, setHeight] = useState(1);
  if (!html) return null;
  const capped = maxHeight != null && height > maxHeight;
  return (
    <WebView
      originWhitelist={["*"]}
      source={{
        html: page(
          html,
          colors,
          (look === "website" ? website(colors) : "") +
            // With a height limit the page inside must be allowed to scroll.
            (maxHeight != null ? "html,body{overflow-y:auto}" : ""),
        ),
      }}
      style={{ height: capped ? maxHeight : height, backgroundColor: "transparent" }}
      scrollEnabled={capped}
      nestedScrollEnabled={capped}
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
