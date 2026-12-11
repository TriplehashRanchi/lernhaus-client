import { useMemo, useRef, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { WebView } from "react-native-webview";
import { Text, TextInput } from "@/components/Text";
import { createStyles, useColors } from "@/theme";

// A small text editor like the website's for questions and replies: bold, italic, bulleted and numbered lists, and links.
// It writes HTML; the server cleans it the same way as the website's editor (lib/rich-text.js), so only those survive.
// The text sits in a web page (contentEditable) because a plain text field can't show bold or lists.

const page = (
  placeholder,
  minHeight,
  colors,
) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>
html,body{margin:0;padding:0;background:transparent}
#e{min-height:${minHeight}px;padding:12px 14px;outline:none;font-family:-apple-system,Roboto,sans-serif;font-size:15.5px;line-height:1.5;color:${colors.text};word-wrap:break-word;box-sizing:border-box}
#e:empty:before{content:attr(data-placeholder);color:${colors.faint}}
#e p{margin:0 0 .5em}#e ul,#e ol{margin:.3em 0;padding-left:1.4em}#e a{color:${colors.brand700}}
#e>:last-child{margin-bottom:0}
</style></head><body><div id="e" contenteditable="true" data-placeholder="${placeholder.replace(/"/g, "&quot;")}"></div>
<script>
var e = document.getElementById("e"), saved = null, lastH = 0;
document.execCommand("defaultParagraphSeparator", false, "p");
function send(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
function empty() { return !e.innerText.trim() && !e.querySelector("li"); }
function report() {
  // A box emptied by deleting everything keeps a stray <br>: clear it so the placeholder shows again.
  if (empty() && e.innerHTML && !e.querySelector("li")) e.innerHTML = "";
  send({ type: "html", html: empty() ? "" : e.innerHTML });
  state();
  size();
}
function state() {
  var s = function (c) { try { return document.queryCommandState(c); } catch (x) { return false; } };
  var node = window.getSelection().anchorNode, link = false;
  while (node && node !== e) { if (node.nodeName === "A") { link = true; break; } node = node.parentNode; }
  send({ type: "state", bold: s("bold"), italic: s("italic"), ul: s("insertUnorderedList"), ol: s("insertOrderedList"), link: link });
}
function size() { var h = Math.ceil(e.getBoundingClientRect().height); if (h !== lastH) { lastH = h; send({ type: "height", height: h }); } }
window.cmd = function (c) { e.focus(); document.execCommand(c, false, null); report(); };
window.keep = function () { var s = window.getSelection(); saved = s.rangeCount ? s.getRangeAt(0).cloneRange() : null; };
window.link = function (url) {
  e.focus();
  if (saved) { var s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); }
  if (saved && !saved.collapsed) document.execCommand("createLink", false, url);
  else document.execCommand("insertHTML", false, '<a href="' + url.replace(/"/g, "&quot;") + '">' + url.replace(/</g, "&lt;") + "</a>&nbsp;");
  report();
};
window.unlink = function () { e.focus(); if (saved) { var s = window.getSelection(); s.removeAllRanges(); s.addRange(saved); } document.execCommand("unlink"); report(); };
window.focusEnd = function () { e.focus(); var r = document.createRange(); r.selectNodeContents(e); r.collapse(false); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); };
e.addEventListener("input", report);
e.addEventListener("focus", function () { send({ type: "focus" }); });
e.addEventListener("blur", function () { send({ type: "blur" }); });
document.addEventListener("selectionchange", state);
// Measure again whenever the box changes size: Android can load the page before it has its real width, and the text
// wrapped in that narrow first layout would otherwise leave the box too tall.
window.addEventListener("load", size);
window.addEventListener("resize", size);
if (window.ResizeObserver) new ResizeObserver(size).observe(e);
size();
</script></body></html>`;

function Tool({ icon, label, active, onPress }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      style={[styles.tool, active && styles.toolOn]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
    >
      {typeof icon === "string" ? (
        <Ionicons
          name={icon}
          size={18}
          color={active ? colors.brand700 : colors.textSoft}
        />
      ) : (
        icon
      )}
    </Pressable>
  );
}

// `onChange(html)` gets "" when the box is empty. Give it a new `key` to clear it after sending.
export function RichEditor({
  placeholder = "",
  onChange,
  minHeight = 110,
  editable = true,
  invalid = false,
  onFocus,
}) {
  const colors = useColors();
  const styles = useStyles();
  const web = useRef(null);
  const [height, setHeight] = useState(minHeight);
  const [state, setState] = useState({});
  const [focused, setFocused] = useState(false);
  const [asking, setAsking] = useState(false); // the "Add link" box
  const [url, setUrl] = useState("");
  // Built again only if the placeholder, height or colours change (each rebuild starts an empty box).
  const html = useMemo(
    () => page(placeholder, minHeight, colors),
    [placeholder, minHeight, colors],
  );

  const run = (js) => web.current?.injectJavaScript(`${js};true;`);

  function onMessage(e) {
    let m;
    try {
      m = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (m.type === "html") onChange?.(m.html);
    else if (m.type === "state") setState(m);
    else if (m.type === "height") setHeight(Math.max(minHeight, m.height));
    else if (m.type === "focus") {
      setFocused(true);
      onFocus?.();
    } else if (m.type === "blur") setFocused(false);
  }

  function addLink() {
    let address = url.trim();
    setAsking(false);
    if (!address) return;
    if (!/^(https?:|mailto:)/i.test(address)) address = `https://${address}`;
    run(`link(${JSON.stringify(address)})`);
  }

  return (
    <View
      style={[
        styles.box,
        focused && styles.boxOn,
        invalid && styles.boxInvalid,
        !editable && { opacity: 0.6 },
      ]}
      pointerEvents={editable ? "auto" : "none"}
    >
      <View style={styles.bar}>
        <Tool
          label="Bold"
          active={state.bold}
          onPress={() => run("cmd('bold')")}
          icon={
            <Text
              style={[
                styles.glyph,
                { fontWeight: "800" },
                state.bold && styles.glyphOn,
              ]}
            >
              B
            </Text>
          }
        />
        <Tool
          label="Italic"
          active={state.italic}
          onPress={() => run("cmd('italic')")}
          icon={
            <Text
              style={[
                styles.glyph,
                { fontStyle: "italic", fontFamily: "serif" },
                state.italic && styles.glyphOn,
              ]}
            >
              I
            </Text>
          }
        />
        <Tool
          label="Bulleted list"
          icon="list"
          active={state.ul}
          onPress={() => run("cmd('insertUnorderedList')")}
        />
        <Tool
          label="Numbered list"
          active={state.ol}
          onPress={() => run("cmd('insertOrderedList')")}
          icon={
            <Text
              style={[
                styles.glyph,
                { fontSize: 13 },
                state.ol && styles.glyphOn,
              ]}
            >
              1.
            </Text>
          }
        />
        {state.link ? (
          <Tool
            label="Remove link"
            icon="unlink"
            active
            onPress={() => run("keep();unlink()")}
          />
        ) : (
          <Tool
            label="Add link"
            icon="link"
            onPress={() => {
              run("keep()");
              setUrl("");
              setAsking(true);
            }}
          />
        )}
      </View>
      <WebView
        ref={web}
        originWhitelist={["*"]}
        source={{ html }}
        onMessage={onMessage}
        style={{ height, backgroundColor: "transparent" }}
        scrollEnabled={false}
        hideKeyboardAccessoryView
        keyboardDisplayRequiresUserAction={false}
        javaScriptEnabled
        onShouldStartLoadWithRequest={(req) =>
          req.url === "about:blank" ||
          req.url.startsWith("data:") ||
          !/^https?:/i.test(req.url)
        }
      />

      <Modal
        visible={asking}
        transparent
        animationType="fade"
        onRequestClose={() => setAsking(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Add a link</Text>
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="https://example.com"
              placeholderTextColor={colors.faint}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onSubmitEditing={addLink}
              style={styles.urlInput}
              accessibilityLabel="Link address"
            />
            <View style={styles.actions}>
              <Pressable
                onPress={() => setAsking(false)}
                style={styles.cancel}
                accessibilityRole="button"
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={addLink}
                style={styles.ok}
                accessibilityRole="button"
              >
                <Text style={styles.okText}>Add link</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  box: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  boxOn: { borderColor: colors.brand600 },
  boxInvalid: { borderColor: colors.danger },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.fillSoft,
  },
  tool: {
    width: 36,
    height: 34,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  toolOn: { backgroundColor: colors.brand50 },
  glyph: { fontSize: 16, color: colors.textSoft },
  glyphOn: { color: colors.brand700 },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 20,
    gap: 14,
  },
  dialogTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  urlInput: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15.5,
    color: colors.text,
  },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  cancel: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600", color: colors.textMuted },
  ok: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: colors.brand600,
    alignItems: "center",
    justifyContent: "center",
  },
  okText: { fontSize: 15, fontWeight: "600", color: colors.onBrand },
}));
