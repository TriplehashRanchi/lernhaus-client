import { useState } from "react";
import { Dimensions, FlatList, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createStyles } from "@/theme";

const TALLEST = 5 / 4; // a tall picture is shown at most this tall (height / width), like Instagram's 4:5
const WIDEST = 1 / 1.91; // and a wide one at least this tall

// A post's pictures, each shown whole at its own shape (never cropped). One picture is shown on its own; several can be
// swiped through, with dots and a counter. The box takes the shape of the first picture. Tapping opens them full screen.
export function PostImages({ images }) {
  const styles = useStyles();
  const [open, setOpen] = useState(-1);
  const [width, setWidth] = useState(0);
  const [ratio, setRatio] = useState(3 / 4); // height / width of the first picture, once it has loaded
  const [page, setPage] = useState(0);
  if (!images?.length) return null;
  const n = images.length;
  const height = Math.round(width * Math.min(TALLEST, Math.max(WIDEST, ratio)));

  const slide = (img, i) => (
    <Pressable key={img.id ?? i} onPress={() => setOpen(i)} style={{ width, height }} accessibilityLabel={n > 1 ? `Picture ${i + 1} of ${n}` : "Picture"}>
      <Image
        source={{ uri: img.url }}
        style={{ width, height }}
        contentFit="contain"
        transition={150}
        onLoad={i === 0 ? (e) => e.source?.width && setRatio(e.source.height / e.source.width) : undefined}
        onError={(e) => console.warn("Post picture did not load", img.url, e?.error)}
      />
    </Pressable>
  );

  return (
    <>
      <View style={styles.box} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
        {width > 0 ? (
          n === 1 ? (
            slide(images[0], 0)
          ) : (
            <>
              <ScrollView
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled
                onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              >
                {images.map(slide)}
              </ScrollView>
              <View style={styles.counter}>
                <Text style={styles.counterText}>
                  {page + 1}/{n}
                </Text>
              </View>
            </>
          )
        ) : null}
      </View>
      {n > 1 ? (
        <View style={styles.dots}>
          {images.map((img, i) => (
            <View key={img.id ?? i} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
      ) : null}
      <Viewer images={images} start={open} onClose={() => setOpen(-1)} />
    </>
  );
}

// Pictures full screen, swiping between them. `start` is the index to open at, or -1 when closed.
export function Viewer({ images, start, onClose }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = Dimensions.get("window");
  return (
    <Modal visible={start >= 0} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.viewer}>
        {start >= 0 ? (
          <FlatList
            data={images}
            horizontal
            pagingEnabled
            initialScrollIndex={start}
            getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
            keyExtractor={(img, i) => img.id ?? String(i)}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => <Image source={{ uri: item.url }} style={{ width, height }} contentFit="contain" />}
          />
        ) : null}
        <Pressable onPress={onClose} style={[styles.close, { top: insets.top + 10 }]} accessibilityLabel="Close" hitSlop={10}>
          <Ionicons name="close" size={26} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

const useStyles = createStyles((colors) => ({
  box: { width: "100%", overflow: "hidden", backgroundColor: colors.fill },
  counter: { position: "absolute", top: 10, right: 10, backgroundColor: "rgba(15,23,42,0.6)", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  counterText: { fontSize: 12, fontWeight: "600", color: "#fff" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 5, marginTop: -4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.brand600 },
  viewer: { flex: 1, backgroundColor: "#000" },
  close: { position: "absolute", right: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
}));
