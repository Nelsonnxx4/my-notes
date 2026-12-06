import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export const spellingKey = new PluginKey<DecorationSet>("noteSpelling");

export function createSpellingPlugin() {
  return new Plugin<DecorationSet>({
    key: spellingKey,
    state: {
      init: () => DecorationSet.empty,
      apply: (tr, previous) => tr.getMeta(spellingKey) ?? previous.map(tr.mapping, tr.doc),
    },
    props: { decorations: state => spellingKey.getState(state) },
    view(view) {
      const worker = new Worker(new URL("./spelling.worker.ts", import.meta.url), { type: "module" });
      let timer: ReturnType<typeof setTimeout>;
      let revision = 0;
      function schedule() {
        const id = ++revision;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const doc = view.state.doc;
          const ranges = new Map<string, { from: number; to: number }[]>();
          doc.descendants((node, pos) => {
            if (node.type.spec.code) return false;
            if (!node.isText || node.marks.some(mark => mark.type.spec.code || mark.type.name === "link")) return;
            for (const match of node.text!.matchAll(/https?:\/\/\S+|[\w.+-]+@[\w.-]+|[\p{L}\p{M}\d_]+(?:['’][\p{L}\p{M}]+)*/gu)) {
              const word = match[0];
              if (word.length > 64 || !/^[A-Za-z]+(?:['’][A-Za-z]+)*$/.test(word)) continue;
              const from = pos + match.index!;
              const occurrences = ranges.get(word) ?? [];
              occurrences.push({ from, to: from + word.length });
              ranges.set(word, occurrences);
            }
          });
          worker.onmessage = (event: MessageEvent<{ id: number; misspelled: string[] }>) => {
            if (event.data.id !== revision || doc !== view.state.doc) return;
            const marks = event.data.misspelled.flatMap(word =>
              (ranges.get(word) ?? []).map(({ from, to }) =>
                Decoration.inline(from, to, { class: "note-misspelling" })),
            );
            view.dispatch(view.state.tr.setMeta(spellingKey, DecorationSet.create(doc, marks)));
          };
          worker.postMessage({ id, words: [...ranges.keys()] });
        }, 250);
      }
      schedule();
      return {
        update(view, previous) { if (!view.state.doc.eq(previous.doc)) schedule(); },
        destroy() { clearTimeout(timer); worker.terminate(); },
      };
    },
  });
}
