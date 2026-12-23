import Typo from "typo-js";
import rules from "typo-js/dictionaries/en_US/en_US.aff?raw";
import words from "typo-js/dictionaries/en_US/en_US.dic?raw";

const dictionary = new Typo("en_US", rules, words);

self.onmessage = (event: MessageEvent<{ id: number; words: string[] }>) => {
  const misspelled = event.data.words.filter(word => !dictionary.check(word.replace(/’/g, "'")));
  self.postMessage({ id: event.data.id, misspelled });
};
