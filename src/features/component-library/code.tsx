import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { mono, site } from './site';

const parts = /('[^']*'|"[^"]*")|(<\/?[A-Z]\w*|\/>|>)|\b(const|import|from|export|function|return)\b|\b([a-zA-Z]+)(?==)|\b(\d+|true|false)\b/g;
const tones = [site.string, site.tag, site.keyword, site.attribute, site.number];

function highlight(code: string) {
  const pieces: {text: string; color: string}[] = [];
  let end = 0;
  for (const match of code.matchAll(parts)) {
    if (match.index > end) pieces.push({text: code.slice(end, match.index), color: site.code});
    pieces.push({text: match[0], color: tones[match.slice(1).findIndex((group) => group !== undefined)]});
    end = match.index + match[0].length;
  }
  if (end < code.length) pieces.push({text: code.slice(end), color: site.code});
  return pieces;
}

export function useCopied() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return {copied, copy: async (text: string) => { await Clipboard.setStringAsync(text); setCopied(true); }};
}

export function CopyMark({done, color}: {done: boolean; color: string}) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {done ? <Path d="M20 6 9 17l-5-5" /> : <><Rect x={9} y={9} width={13} height={13} rx={2} /><Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>}
    </Svg>
  );
}

export function Code({children}: {children: string}) {
  const {copied, copy} = useCopied();
  return (
    <View style={styles.block}>
      <Text selectable style={styles.code}>
        {highlight(children).map(({text, color}, index) => <Text key={index} style={{color}}>{text}</Text>)}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={copied ? 'Copied' : 'Copy code'} onPress={() => void copy(children)} style={styles.copy}>
        <CopyMark done={copied} color={site.subtle} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  block: {backgroundColor: site.base, paddingTop: 14, paddingBottom: 14, paddingLeft: 16, paddingRight: 48},
  code: {fontFamily: mono, fontSize: 13, lineHeight: 19.5, color: site.code},
  copy: {position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 6, alignItems: 'center', justifyContent: 'center'},
});
