import definitions from './components.json';
import type {PartId} from './parts';
export type Component = {
  id:string; part:PartId; name:string; form:string; summary:string;
  input:string; output:string; links:string[]; note?:string;
};
export const components = definitions as Component[];
export const componentById = new Map(components.map(component => [component.id, component]));
export const componentsFor = (part:PartId) => components.filter(component => component.part === part);
