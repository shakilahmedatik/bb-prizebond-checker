import type { Logger, DestinationStream } from 'pino'

declare module 'pino-http' {
  interface Options<
    IM = import('http').IncomingMessage,
    SR = import('http').ServerResponse,
    CustomLevels extends string = never
  > {
    logger?: Logger<CustomLevels, boolean>
  }

  interface HttpLogger<
    IM = import('http').IncomingMessage,
    SR = import('http').ServerResponse,
    CustomLevels extends string = never
  > {
    logger: Logger<CustomLevels, boolean>
  }

  type FixedOptions<
    IM = import('http').IncomingMessage,
    SR = import('http').ServerResponse,
    CustomLevels extends string = never
  > = Omit<Options<IM, SR, CustomLevels>, 'logger'> & {
    logger?: Logger<CustomLevels, boolean>
  }

  function PinoHttp<
    IM = import('http').IncomingMessage,
    SR = import('http').ServerResponse,
    CustomLevels extends string = never
  >(
    opts: FixedOptions<IM, SR, CustomLevels>,
    stream?: DestinationStream
  ): HttpLogger<IM, SR, CustomLevels>
}

declare module 'http' {
  interface IncomingMessage {
    log: Logger<never, boolean>
    allLogs: Logger<never, boolean>[]
  }

  interface OutgoingMessage {
    log: Logger<never, boolean>
    allLogs: Logger<never, boolean>[]
  }
}
