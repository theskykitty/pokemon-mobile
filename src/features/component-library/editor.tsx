import { createElement, useState, type ChangeEvent } from 'react';
import { Platform, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { shadows as shadowTokens } from '@/design';
import tokens from '@/design/tokens.json';

import { mono, sans, site } from './site';

type Value = string | number;

export function readToken(path: string): Value | undefined {
  let value: unknown = tokens;
  for (const key of path.split('.')) value = (value as Record<string, unknown> | undefined)?.[key];
  return typeof value === 'string' || typeof value === 'number' ? value : undefined;
}

async function save(path: string, value: Value) {
  try {
    const response = await fetch('/api/design', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({path, value})});
    if (response.ok) return undefined;
    const {error} = await response.json() as {error?: string};
    return error ?? 'Not saved';
  } catch {
    return 'Not saved, the dev server is not running';
  }
}

/** A token that can be rewritten. Enter or leaving the field saves it, the app reloads with it at once. */
export function TokenValue({path, width = 104}: {path: string; width?: number}) {
  const current = readToken(path);
  const [draft, setDraft] = useState<string>();
  const [error, setError] = useState<string>();
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setDraft(undefined);
  }
  if (current === undefined) return null;
  const isColor = typeof current === 'string' && current.startsWith('#');
  const shown = draft ?? String(current);

  async function commit(next: string) {
    const text = next.trim();
    if (text === String(current)) { setDraft(undefined); setError(undefined); return; }
    const value = typeof current === 'number' ? Number(text.replace(',', '.')) : text;
    if (text === '' || (typeof value === 'number' && Number.isNaN(value))) { setError('Not a valid value'); return; }
    setError(await save(path, value));
  }

  // Phones only show the values, a computer writes them.
  if (Platform.OS !== 'web') return <Text selectable style={styles.value}>{String(current)}</Text>;
  return (
    <View style={{gap: 4}}>
      <View style={styles.row}>
        {isColor && createElement('input', {
          type: 'color', 'aria-label': `Pick ${path}`, value: shown.slice(0, 7),
          // The picker knows no transparency, so the old one stays.
          onChange: (event: ChangeEvent<HTMLInputElement>) => setDraft((event.target.value + String(current).slice(7)).toUpperCase()),
          onBlur: () => void commit(shown),
          style: {width: 24, height: 24, padding: 0, border: 0, background: 'none', cursor: 'pointer'},
        })}
        <TextInput accessibilityLabel={path} value={shown} onChangeText={setDraft} onBlur={() => void commit(shown)}
          onSubmitEditing={() => void commit(shown)} autoCapitalize="none" autoCorrect={false} spellCheck={false}
          style={[styles.input, {width}, error !== undefined && styles.wrong]} />
      </View>
      {error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
}

function Preview({path}: {path: string}) {
  const [group, name] = path.split('.');
  const value = readToken(path);
  if (typeof value === 'string' && value.startsWith('#')) return <View style={styles.checker}><View style={[styles.swatch, {backgroundColor: value}]} /></View>;
  if (typeof value === 'number' && (group === 'space' || group === 'size' || group === 'icon')) return <View style={[styles.bar, {width: Math.min(96, Math.max(1, value))}]} />;
  if (typeof value === 'number' && group === 'radius') return <View style={[styles.corner, {borderTopLeftRadius: Math.min(value, 40)}]} />;
  if (group === 'shadows') return <View style={[styles.shadow, {boxShadow: shadowTokens[name as keyof typeof shadowTokens]}]} />;
  return null;
}

export function TokenTable({rows, wide}: {rows: readonly {path: string; about?: string}[]; /** Shadows are long. */ wide?: boolean}) {
  const narrow = useWindowDimensions().width < 768;
  const preview = [styles.preview, narrow && {width: 40}];
  // On a narrow screen the value goes under the name.
  const value = narrow ? {width: '100%' as const, paddingLeft: 56} : {width: wide ? 340 : 156};
  return (
    <View style={styles.table}>
      {!narrow && <View style={[styles.line, styles.head]}>
        <Text style={[styles.th, styles.preview]}>Preview</Text>
        <Text style={[styles.th, styles.name]}>Token</Text>
        <Text style={[styles.th, value]}>Value</Text>
      </View>}
      {rows.map(({path, about}) => (
        <View key={path} style={[styles.line, narrow && {flexWrap: 'wrap', rowGap: 6}]}>
          <View style={preview}><Preview path={path} /></View>
          <View style={styles.name}>
            <Text selectable style={styles.token}>{path}</Text>
            {about && <Text style={styles.about}>{about}</Text>}
          </View>
          <View style={value}><TokenValue path={path} width={wide && !narrow ? 316 : wide ? 210 : 108} /></View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: 6},
  value: {fontFamily: mono, fontSize: 12, color: site.ink},
  input: {height: 28, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: site.line, backgroundColor: site.base, color: site.ink, fontFamily: mono, fontSize: 12},
  wrong: {borderColor: '#E5484D'},
  error: {fontFamily: sans, fontSize: 12, color: '#CE2C31'},
  checker: {width: 28, height: 28, borderRadius: 8, overflow: 'hidden', backgroundColor: '#BDBDBD', borderWidth: 1, borderColor: site.line},
  swatch: {flex: 1},
  bar: {height: 12, borderRadius: 2, backgroundColor: site.ink},
  corner: {width: 32, height: 32, borderTopWidth: 2, borderLeftWidth: 2, borderColor: site.ink, backgroundColor: site.tint},
  shadow: {width: 40, height: 32, borderRadius: 8, backgroundColor: site.base},
  table: {borderWidth: 1, borderColor: site.line, borderRadius: 8, backgroundColor: site.base, overflow: 'hidden'},
  line: {flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: site.line},
  head: {borderTopWidth: 0, backgroundColor: site.canvas},
  th: {fontFamily: sans, fontSize: 13, lineHeight: 18, fontWeight: '600', color: site.ink},
  preview: {width: 96},
  name: {flex: 1, minWidth: 0, gap: 2},
  token: {fontFamily: mono, fontSize: 12, lineHeight: 16, color: site.ink},
  about: {fontFamily: sans, fontSize: 13, lineHeight: 18, color: site.subtle},
});
