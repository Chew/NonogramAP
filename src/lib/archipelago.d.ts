/* Types for the bundled archipelago.js client (original build used by the old site). */
/* eslint-disable @typescript-eslint/no-explicit-any */
export class Client {
  constructor(...args: any[])
  items: any
  socket: any
  room: any
  messages: any
  players: any
  storage: any
  login(hostport: string, name: string, game?: string, options?: any): Promise<any>
  check(...locations: number[]): any
  goal(): any
}
