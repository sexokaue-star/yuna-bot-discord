import 'dotenv/config';
import { createHash } from 'node:crypto';
export interface Env { token:string; clientId:string; port:number; clientSecret?:string; databaseUrl?:string; sessionSecret:string; publicUrl?:string; noLogin:boolean; mpAccessToken?:string; mpWebhookSecret?:string; mpEnvironment:'test'|'production'; mpSimulateApproved:boolean; }
export function loadEnv(source:NodeJS.ProcessEnv=process.env):Env{
 const noLogin=source.KUROVA_NO_LOGIN==='1'; const token=source.DISCORD_TOKEN?.trim()||(noLogin?'':''); const clientId=source.CLIENT_ID?.trim();
 if((!token&&!noLogin)||!clientId) throw new Error('DISCORD_TOKEN e CLIENT_ID são obrigatórios.');
 const port=Number(source.PORT??10000); if(!Number.isInteger(port)||port<=0) throw new Error('PORT inválida.');
 const sessionSecret=source.SESSION_SECRET?.trim()||createHash('sha256').update(token+clientId).digest('hex');
 return {token,clientId,port,clientSecret:source.DISCORD_CLIENT_SECRET?.trim()||undefined,databaseUrl:source.DATABASE_URL?.trim()||undefined,sessionSecret,publicUrl:source.PUBLIC_URL?.trim()?source.PUBLIC_URL.trim().replace(/\/$/,''):undefined,noLogin,mpAccessToken:source.MERCADO_PAGO_ACCESS_TOKEN?.trim()||undefined,mpWebhookSecret:source.MERCADO_PAGO_WEBHOOK_SECRET?.trim()||undefined,mpEnvironment:source.MERCADO_PAGO_ENVIRONMENT?.trim()==='production'?'production':'test',mpSimulateApproved:source.MERCADO_PAGO_SIMULATE_APPROVED?.trim()==='1'};
}
