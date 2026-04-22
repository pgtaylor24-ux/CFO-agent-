import { google, gmail_v1 } from 'googleapis'
import { OAuth2Client } from 'google-auth-library'

export function getOAuthClient(): OAuth2Client {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  )
}

export function getAuthenticatedClient(accessToken: string, refreshToken: string): OAuth2Client {
  const oauth2Client = getOAuthClient()
  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
  })
  return oauth2Client
}

export function getGmailClient(auth: OAuth2Client): gmail_v1.Gmail {
  return google.gmail({ version: 'v1', auth })
}

export function getAuthUrl(): string {
  const oauth2Client = getOAuthClient()
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/gmail.modify',
      'https://www.googleapis.com/auth/calendar',
      'https://www.googleapis.com/auth/drive.file',
      'openid',
      'email',
      'profile',
    ],
  })
}

export async function exchangeCodeForTokens(code: string) {
  const oauth2Client = getOAuthClient()
  const { tokens } = await oauth2Client.getToken(code)
  return tokens
}

export async function watchGmailInbox(
  auth: OAuth2Client,
  userId = 'me'
): Promise<{ historyId: string; expiration: string }> {
  const gmail = getGmailClient(auth)
  const res = await gmail.users.watch({
    userId,
    requestBody: {
      topicName: process.env.GMAIL_PUBSUB_TOPIC,
      labelIds: ['INBOX'],
    },
  })
  return {
    historyId: res.data.historyId ?? '',
    expiration: res.data.expiration ?? '',
  }
}

export interface ParsedMessage {
  gmailMessageId: string
  gmailThreadId: string
  fromAddress: string
  toAddress: string
  subject: string
  bodyText: string
  bodyHtml: string
  receivedAt: Date
}

export async function fetchMessageById(
  auth: OAuth2Client,
  messageId: string,
  userId = 'me'
): Promise<ParsedMessage | null> {
  const gmail = getGmailClient(auth)
  const res = await gmail.users.messages.get({
    userId,
    id: messageId,
    format: 'full',
  })

  const msg = res.data
  if (!msg.id || !msg.threadId) return null

  const headers = msg.payload?.headers ?? []
  const getHeader = (name: string) =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? ''

  const bodyText = extractBody(msg.payload, 'text/plain')
  const bodyHtml = extractBody(msg.payload, 'text/html')

  return {
    gmailMessageId: msg.id,
    gmailThreadId: msg.threadId,
    fromAddress: getHeader('from'),
    toAddress: getHeader('to'),
    subject: getHeader('subject'),
    bodyText,
    bodyHtml,
    receivedAt: new Date(parseInt(msg.internalDate ?? '0')),
  }
}

function extractBody(
  payload: gmail_v1.Schema$MessagePart | undefined,
  mimeType: string
): string {
  if (!payload) return ''

  if (payload.mimeType === mimeType && payload.body?.data) {
    return Buffer.from(payload.body.data, 'base64').toString('utf-8')
  }

  if (payload.parts) {
    for (const part of payload.parts) {
      const result = extractBody(part, mimeType)
      if (result) return result
    }
  }

  return ''
}

export async function getHistoryChanges(
  auth: OAuth2Client,
  startHistoryId: string,
  userId = 'me'
): Promise<gmail_v1.Schema$History[]> {
  const gmail = getGmailClient(auth)
  const res = await gmail.users.history.list({
    userId,
    startHistoryId,
    historyTypes: ['messageAdded'],
  })
  return res.data.history ?? []
}

export async function sendEmail(
  auth: OAuth2Client,
  options: {
    to: string
    subject: string
    body: string
    threadId?: string
  },
  userId = 'me'
): Promise<{ messageId: string; threadId: string }> {
  const gmail = getGmailClient(auth)

  const emailLines = [
    `To: ${options.to}`,
    `Subject: ${options.subject}`,
    `Content-Type: text/plain; charset=utf-8`,
    ``,
    options.body,
  ]

  const raw = Buffer.from(emailLines.join('\n'))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

  const res = await gmail.users.messages.send({
    userId,
    requestBody: {
      raw,
      ...(options.threadId ? { threadId: options.threadId } : {}),
    },
  })

  return {
    messageId: res.data.id ?? '',
    threadId: res.data.threadId ?? '',
  }
}

export function extractEmailAddress(rawEmail: string): string {
  const match = rawEmail.match(/<([^>]+)>/) ?? rawEmail.match(/([^\s<>]+@[^\s<>]+)/)
  return match?.[1] ?? rawEmail
}
