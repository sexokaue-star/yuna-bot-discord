import 'dotenv/config';
import { createHash } from 'node:crypto';
export interface Env { token:string; clientId:string; port:number; clientSecret?:string; databaseUrl?:string; sessionSecret:string; publicUrl:string; }
export function loadEnv(source:NodeJS.ProcessEnv=process.env):Env{
 const token=source.DISCORD_TOKEN?.trim(); const clientId=source.CLIENT_ID?.trim();
 if(!token||!clientId) throw new Error('DISCORD_TOKEN e CLIENT_ID são obrigatórios.');
 const port=Number(source.PORT??10000); if(!Number.isInteger(port)||port<=0) throw new Error('PORT inválida.');
 const sessionSecret=source.SESSION_SECRET?.trim()||createHash('sha256').update(token+clientId).digest('hex');
 return {token,clientId,port,clientSecret:source.DISCORD_CLIENT_SECRET?.trim()||undefined,databaseUrl:source.DATABASE_URL?.trim()||undefined,sessionSecret,publicUrl:(source.PUBLIC_URL?.trim()||'https://yuna-bot-discord-1.onrender.com').replace(/\/$/,'')};
}
