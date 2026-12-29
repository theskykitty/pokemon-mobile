import { Redirect } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Code, CopyMark, useCopied } from './code';
import { TokenTable } from './editor';
import { entries, type Entry } from './examples';
import { foundations } from './foundations';
import { Shell, useLayout } from './shell';
import { mono, rail, sans, site } from './site';

type Part = {title: string; about?: string; nested?: boolean; body: ReactNode};

function Demo({entry: {demos}, index}: {entry: Entry; index: number}) {
  const {Example, code} = demos[index];
  return <View style={styles.demo}><View style={styles.stage}><Example /></View><View style={styles.hairline} /><Code>{code}</Code></View>;
}

function Props({rows}: {rows: NonNullable<Entry['props']>}) {
  return (
    <ScrollView horizontal contentContainerStyle={{minWidth: '100%'}}>
      <View style={styles.table}>
        <View style={styles.tr}>{['Prop', 'Type', 'Default', 'Description'].map((label, index) => <Text key={label} style={[styles.th, columns[index]]}>{label}</Text>)}</View>
        {rows.map(([name, kind, fallback, about]) => (
          <View key={name} style={[styles.tr, styles.trLine]}>
            <Text selectable style={[styles.td, columns[0], {color: site.ink}]}>{name}</Text>
            <View style={[styles.cell, columns[1]]}><Text selectable style={styles.chip}>{kind}</Text></View>
            <Text style={[styles.td, columns[2]]}>{fallback}</Text>
            <Text style={[styles.tdText, columns[3]]}>{about}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function partsOf(id: string): {title: string; about: string; parts: readonly Part[]; markdown: string} | undefined {
  const entry = entries.find((item) => item.id === id);
  if (entry) {
    const {title, about, demos, props, file, tokens} = entry;
    return {title, about, parts: [
      {title: 'Examples', body: null},
      ...demos.map((demo, index) => ({title: demo.title, about: demo.about, nested: true, body: <Demo entry={entry} index={index} />})),
      ...(props ? [{title: 'API reference', body: <Props rows={props} />}] : []),
      {title: 'Design tokens', about: 'A change here changes them everywhere in the app.', body: <TokenTable rows={tokens.map((path) => ({path}))} wide={tokens.some((path) => path.startsWith('shadows.'))} />},
      {title: 'Source', body: <View style={styles.demo}><Code>{file}</Code></View>},
    ], markdown: `# ${title}\n\n${about}\n\n${demos.map((demo) => `## ${demo.title}\n\n\`\`\`tsx\n${demo.code}\n\`\`\``).join('\n\n')}\n\nSource: ${file}\n`};
  }
  const foundation = foundations.find((item) => item.id === id);
  return foundation && {title: foundation.title, about: foundation.about, markdown: `# ${foundation.title}\n\n${foundation.about}\n`,
    parts: foundation.sections.map(({title, about, Body}) => ({title, about, body: <Body />}))};
}

export function LibraryPage({id}: {id: string}) {
  const page = partsOf(id);
  const {wide, contents} = useLayout();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<Record<string, number>>({});
  const column = useRef(0);
  const [active, setActive] = useState<string>();
  const [scrolled, setScrolled] = useState(false);
  const [headHeight, setHeadHeight] = useState(136);
  const {copied, copy} = useCopied();
  if (!page) return <Redirect href="/components" />;
  const {title, about, parts, markdown} = page;
  const shownActive = active ?? parts[0].title;
  const side = wide ? 48 : 20;

  return (
    <Shell current={id} title={scrolled ? title : undefined}>
      <ScrollView ref={scroll} scrollEventThrottle={32} onScroll={({nativeEvent: {contentOffset: {y}}}) => {
        setScrolled(y > 84);
        const passed = parts.filter((part) => column.current + (offsets.current[part.title] ?? Infinity) <= y + 96);
        setActive((passed.at(-1) ?? parts[0]).title);
      }}>
        <View style={[styles.head, {paddingHorizontal: side}]} onLayout={({nativeEvent}) => setHeadHeight(nativeEvent.layout.height)}>
          <View style={{flex: 1, minWidth: 0}}>
            <Text accessibilityRole="header" aria-level={1} style={styles.h1}>{title}</Text>
            <Text style={styles.lead}>{about}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void copy(markdown)} style={styles.copy}>
            <CopyMark done={copied} color={site.ink} /><Text style={styles.copyText}>{copied ? 'Copied' : 'Copy page'}</Text>
          </Pressable>
        </View>
        <View style={[styles.column, {marginHorizontal: side}]} onLayout={({nativeEvent}) => { column.current = nativeEvent.layout.y; }}>
          {parts.map((part) => (
            <View key={part.title} onLayout={({nativeEvent}) => { offsets.current[part.title] = nativeEvent.layout.y; }}>
              <Text accessibilityRole="header" aria-level={part.nested ? 3 : 2} style={part.nested ? styles.h3 : styles.h2}>{part.title}</Text>
              {part.about && <Text style={styles.paragraph}>{part.about}</Text>}
              {part.body}
            </View>
          ))}
        </View>
      </ScrollView>
      {contents && <View style={[styles.toc, {top: rail + (scrolled ? 48 : headHeight + 48)}]}>
        <Text style={styles.tocTitle}>On this page</Text>
        {parts.map((part) => {
          const current = part.title === shownActive;
          return (
            <Pressable key={part.title} accessibilityRole="link" style={[styles.tocLink, part.nested && {paddingLeft: 28}, current && {borderLeftColor: site.brand}]}
              onPress={() => scroll.current?.scrollTo({y: column.current + (offsets.current[part.title] ?? 0) - 24, animated: true})}>
              <Text style={[styles.tocText, current && styles.tocActive]}>{part.title}</Text>
            </Pressable>
          );
        })}
      </View>}
    </Shell>
  );
}

const columns = [{width: 110}, {width: 190}, {width: 90}, {flex: 1, minWidth: 180}] as const;

const styles = StyleSheet.create({
  head: {flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingTop: 48, paddingBottom: 32, borderBottomWidth: 1, borderBottomColor: site.line},
  h1: {fontFamily: sans, fontSize: 36, lineHeight: 40, letterSpacing: -0.9, fontWeight: '600', color: site.ink},
  lead: {marginTop: 8, maxWidth: 600, fontFamily: sans, fontSize: 16, lineHeight: 24, letterSpacing: -0.16, color: site.subtle},
  copy: {height: 32, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: site.line, backgroundColor: site.base},
  copyText: {fontFamily: sans, fontSize: 13, fontWeight: '500', color: site.ink},
  column: {maxWidth: 689, paddingBottom: 96},
  h2: {marginTop: 48, marginBottom: 16, fontFamily: sans, fontSize: 24, lineHeight: 32, letterSpacing: -0.6, fontWeight: '600', color: site.ink},
  h3: {marginTop: 24, marginBottom: 16, fontFamily: sans, fontSize: 20, lineHeight: 28, letterSpacing: -0.5, fontWeight: '600', color: site.ink},
  paragraph: {marginTop: -8, marginBottom: 16, fontFamily: sans, fontSize: 14, lineHeight: 22.75, color: site.subtle},
  demo: {borderWidth: 1, borderColor: site.line, borderRadius: 8, overflow: 'hidden', backgroundColor: site.canvas},
  stage: {minHeight: 120, padding: 32, alignItems: 'center', justifyContent: 'center'},
  hairline: {height: 1, backgroundColor: site.line},
  table: {flex: 1, borderWidth: 1, borderColor: site.line, borderRadius: 8, overflow: 'hidden', backgroundColor: site.base},
  tr: {flexDirection: 'row', alignItems: 'center'},
  trLine: {borderTopWidth: 1, borderTopColor: site.line},
  th: {paddingHorizontal: 16, paddingVertical: 12, fontFamily: sans, fontSize: 13, lineHeight: 18, fontWeight: '600', color: site.ink},
  td: {paddingHorizontal: 16, paddingVertical: 12, fontFamily: mono, fontSize: 12, lineHeight: 16, color: site.subtle},
  tdText: {paddingHorizontal: 16, paddingVertical: 12, fontFamily: sans, fontSize: 13, lineHeight: 18, color: site.subtle},
  cell: {paddingHorizontal: 16, alignItems: 'flex-start'},
  chip: {fontFamily: mono, fontSize: 10.5, lineHeight: 15, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: site.line, color: site.ink, overflow: 'hidden'},
  toc: {position: 'absolute', right: 24, width: 230},
  tocTitle: {marginBottom: 12, fontFamily: sans, fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', color: site.subtle},
  tocLink: {minHeight: 24, marginBottom: 8, justifyContent: 'center', paddingLeft: 16, borderLeftWidth: 2, borderLeftColor: site.line},
  tocText: {fontFamily: sans, fontSize: 13, lineHeight: 18.57, color: site.subtle},
  tocActive: {fontWeight: '500', color: site.ink},
});
