import type { Agent, W3cCredentialRecord } from '@credo-ts/core'
import * as issue from '@openvtc/trust-tasks/vrc/relationships/issue/0.1/payload'
import * as session from '@openvtc/trust-tasks/witness/session/0.1/payload'

import { TrustTaskDocumentRepository } from '../../trust-tasks/services/TrustTaskDocumentRepository'
import { taskCitationOf } from '../../trust-tasks/taskCitation'
import { RelationshipDidRepository } from '../repositories/RelationshipDidRepository'

import { toRawCredential } from './rcardDisplayUtils'
import { extractWitnessInfo, getVerifiedWitnessCredentialsForSubject } from './witnessCredentialUtils'
import { WITNESS_EXCHANGE_TAG } from './witnessMatch'

export type WitnessFeedback = 'unfinished' | 'contactUnconfirmed' | 'nearnessUnchecked' | 'nearnessOneSide'

export const OWN_SESSION_GRACE_MS = 5 * 60_000
export const CONTACT_SHARE_GRACE_MS = 10 * 60_000

export interface OwnWitnessSession {
  sessionId: string
  exchangeId: string
  myDid: string
  contactDid: string
  startedAt: number
  over: boolean
}

export async function loadOwnWitnessSessions(
  agent: Agent,
  contactDids: readonly string[]
): Promise<OwnWitnessSession[]> {
  const all = await agent.dependencyManager.resolve(RelationshipDidRepository).getAll(agent.context)
  const relationships = all.filter((r) => contactDids.includes(r.counterpartyRelationshipDid ?? ''))
  if (relationships.length === 0) return []

  const documents = agent.dependencyManager.resolve(TrustTaskDocumentRepository)
  const contactConnections = new Set(all.map((r) => r.connectionId))
  const opened = await documents.findByQuery(agent.context, { typeUri: session.TYPE_URI, role: 'request' })

  const sessions: OwnWitnessSession[] = []
  for (const record of opened) {
    const doc = record.document as {
      id?: string
      issuer?: string
      issuedAt?: string
      parentThreadId?: string
      payload?: { parties?: string[] }
    }
    if (!record.connectionId || contactConnections.has(record.connectionId)) continue
    const relationship = relationships.find(
      (r) =>
        doc.payload?.parties?.[0] === r.myRelationshipDid && doc.payload?.parties?.[1] === r.counterpartyRelationshipDid
    )
    const startedAt = Date.parse(doc.issuedAt ?? '')
    if (!relationship?.counterpartyRelationshipDid || !doc.id || !doc.parentThreadId) continue
    if (!Number.isFinite(startedAt)) continue

    let over = false
    if (relationship.connectionId) {
      const connection = await agent.modules.didcomm.connections.findById(relationship.connectionId)
      const issues = await documents.findByQuery(agent.context, {
        typeUri: issue.TYPE_URI,
        connectionId: relationship.connectionId,
        role: 'request',
      })
      over = issues.some((r) => r.document.threadId === doc.parentThreadId && r.document.issuer === connection?.did)
    }

    sessions.push({
      sessionId: doc.id,
      exchangeId: doc.parentThreadId,
      myDid: relationship.myRelationshipDid as string,
      contactDid: relationship.counterpartyRelationshipDid,
      startedAt,
      over,
    })
  }
  return sessions
}

const issuerOf = (record: W3cCredentialRecord): string | undefined => {
  const issuer = toRawCredential(record)?.issuer as string | { id?: string } | undefined
  return typeof issuer === 'string' ? issuer : issuer?.id
}

const tagsOf = (record: W3cCredentialRecord) => (record.getTags?.() ?? {}) as Record<string, unknown>

export function witnessFeedback(
  sessions: readonly OwnWitnessSession[],
  records: W3cCredentialRecord[],
  now: number = Date.now()
): { message?: WitnessFeedback; dueAt?: number } {
  if (sessions.length === 0) return {}

  const latest = sessions.reduce((a, b) => (b.startedAt > a.startedAt ? b : a))
  const attempt = sessions.filter((s) => s.exchangeId === latest.exchangeId)
  const sessionIds = new Set(attempt.map((s) => s.sessionId))
  const own = getVerifiedWitnessCredentialsForSubject(records, latest.myDid).find((record) => {
    const raw = toRawCredential(record)
    const context = raw && taskCitationOf(raw as unknown as Record<string, unknown>).taskContext
    return typeof context === 'string' && sessionIds.has(context)
  })

  let dueAt: number | undefined
  if (!own) {
    const settledAt = latest.startedAt + OWN_SESSION_GRACE_MS
    if (latest.over || now >= settledAt) return { message: 'unfinished' }
    dueAt = settledAt
  } else {
    const confirmed = getVerifiedWitnessCredentialsForSubject(records, latest.contactDid).some((theirs) => {
      const exchange = tagsOf(theirs)[WITNESS_EXCHANGE_TAG]
      return issuerOf(theirs) === issuerOf(own) && (!exchange || exchange === latest.exchangeId)
    })
    if (!confirmed) {
      const settledAt = latest.startedAt + CONTACT_SHARE_GRACE_MS
      if (now >= settledAt) return { message: 'contactUnconfirmed' }
      dueAt = settledAt
    }
  }

  const verifiedFor = (dids: string[]) =>
    dids.flatMap((did) => getVerifiedWitnessCredentialsForSubject(records, did)).map(extractWitnessInfo)
  const theirs = verifiedFor([...new Set(sessions.map((s) => s.contactDid))])
  if (theirs.length === 0 || theirs.some((info) => info?.metInPerson)) return { dueAt }
  const ours = verifiedFor([...new Set(sessions.map((s) => s.myDid))])
  if (ours.length === 0) return { dueAt }
  const nearHere = ours.some((info) => info?.locality?.outcome === 'confirmed')
  return { message: nearHere ? 'nearnessOneSide' : 'nearnessUnchecked', dueAt }
}
