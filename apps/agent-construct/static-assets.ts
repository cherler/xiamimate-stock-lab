import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Both distributions retain the same notices; no backend files are copied. */
export function constructNotices(prefix=''):Plugin {
  return {
    name:'construct-notices',
    generateBundle(){
      for(const [name,url] of [
        ['LICENSE.txt',new URL('../../LICENSE',import.meta.url)],
        ['THIRD_PARTY.txt',new URL('./THIRD_PARTY.txt',import.meta.url)],
      ] as const){
        this.emitFile({type:'asset',fileName:prefix+name,source:readFileSync(url,'utf8')});
      }
    },
  };
}
