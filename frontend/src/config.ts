export type Config={apiUrl:string;region:string;issuer:string;clientId:string;domain:string;mapStyleUrl?:string;rasterTileUrl?:string;localDemo?:boolean};
export async function config():Promise<Config>{const r=await fetch('/runtime-config.json',{cache:'no-store'});if(!r.ok)throw Error('Runtime config missing. Run scripts/write_runtime_config.py or scripts/local_demo.py.');return r.json();}
