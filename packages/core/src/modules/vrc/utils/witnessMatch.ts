import type { Agent } from '@credo-ts/core'
import { W3cCredentialRecord, W3cCredentialRepository } from '@credo-ts/core'
import { DidCommConnectionRepository } from '@credo-ts/didcomm'

import { isWitnessCredential } from '../credentialTypes'
import { RelationshipDidRepository } from '../repositories/RelationshipDidRepository'

import { toRawCredential } from './rcardDisplayUtils'
import { extractWitnessInfo, WITNESS_IN_PERSON_TAG, WITNESS_VERIFIED_TAG } from './witnessCredentialUtils'

export const WITNESS_EXCHANGE_TAG = 'witnessExchangeId'

export const WITNESS_SESSION_METADATA = 'witnessSession'

export const UNMATCHED_WITNESS_OFFER_METADATA = 'unmatchedWitnessOffer'

const LOG_PREFIX = '[VRC:WitnessMatch]'

interface WitnessEntry {
  record: W3cCredentialRecord
  subjectId: string
  issuerId: string
  exchangeId?: string
  verified: boolean
  inPerson: boolean
}

function witnessEntry(record: W3cCredentialRecord): WitnessEntry | undefined {
  try {
    return readWitnessEntry(record)
  } catch {
    return undefined
  }
}

function readWitnessEntry(record: W3cCredentialRecord): WitnessEntry | undefined {
  const raw = toRawCredential(record)
  if (!raw || !isWitnessCredential(raw)) return undefined
  const subject = Array.isArray(raw.credentialSubject) ? raw.credentialSubject[0] : raw.credentialSubject
  const issuerId = typeof raw.issuer === 'string' ? raw.issuer : raw.issuer?.id
  if (!subject?.id || !issuerId) return undefined
  const tags = (record.getTags?.() ?? {}) as Record<string, unknown>
  return {
    record,
    subjectId: subject.id,
    issuerId,
    exchangeId: tags[WITNESS_EXCHANGE_TAG] as string | undefined,
    verified: tags[WITNESS_VERIFIED_TAG] === 'true',
    inPerson: tags[WITNESS_IN_PERSON_TAG] === 'true',
  }
}

const confirmsLocality = (record: W3cCredentialRecord): boolean =>
  extractWitnessInfo(record)?.locality?.outcome === 'confirmed'

export async function reconcileWitnessMarks(agent: Agent): Promise<void> {
  try {
    const entries = (await agent.w3cCredentials.getAll())
      .map(witnessEntry)
      .filter((entry): entry is WitnessEntry => entry !== undefined)
    if (entries.length === 0) return

    const relationships = await agent.dependencyManager.resolve(RelationshipDidRepository).getAll(agent.context)

    for (const theirs of entries) {
      if (!theirs.exchangeId && !theirs.verified) continue
      const myDids = new Set(
        relationships.filter((r) => r.counterpartyRelationshipDid === theirs.subjectId).map((r) => r.myRelationshipDid)
      )
      if (myDids.size === 0) continue

      const matches = entries.filter(
        (ours) =>
          ours.verified &&
          myDids.has(ours.subjectId) &&
          ours.issuerId === theirs.issuerId &&
          (!theirs.exchangeId || ours.exchangeId === theirs.exchangeId)
      )
      const matched = matches.length > 0
      const inPerson = confirmsLocality(theirs.record) && matches.some((ours) => confirmsLocality(ours.record))
      if (matched === theirs.verified && inPerson === theirs.inPerson) continue

      theirs.record.setTag(WITNESS_VERIFIED_TAG as never, (matched ? 'true' : 'false') as never)
      theirs.record.setTag(WITNESS_IN_PERSON_TAG as never, (inPerson ? 'true' : 'false') as never)
      await agent.dependencyManager.resolve(W3cCredentialRepository).update(agent.context, theirs.record)
      agent.config.logger.info(
        `${LOG_PREFIX} contact's witness credential ${matched ? 'matched' : 'unmatched'} (${theirs.record.id})`
      )
    }
  } catch (error) {
    agent.config.logger.warn(`${LOG_PREFIX} could not reconcile witness marks: ${(error as Error).message}`)
  }
}

export async function hideContactWitnessOffers(agent: Agent): Promise<void> {
  try {
    const routed = (await agent.w3cCredentials.getAll()).filter((r) => r.metadata?.get('witnessCredentialRouting'))
    if (routed.length === 0) return
    const exchanges = await agent.modules.didcomm.credentials.getAll()
    for (const record of routed) {
      for (const exchange of exchanges) {
        const bound = exchange.credentials.some(
          (c: { credentialRecordId: string }) => c.credentialRecordId === record.id
        )
        if (!bound || !exchange.connectionId) continue
        if (!(await isRelationshipConnection(agent, exchange.connectionId))) continue
        exchange.metadata.set(UNMATCHED_WITNESS_OFFER_METADATA, { hidden: true })
        await agent.modules.didcomm.credentials.update(exchange)
        record.metadata.delete('witnessCredentialRouting')
        await agent.dependencyManager.resolve(W3cCredentialRepository).update(agent.context, record)
      }
    }
  } catch (error) {
    agent.config.logger.warn(`${LOG_PREFIX} could not re-check routed witness credentials: ${(error as Error).message}`)
  }
}

export async function isRelationshipConnection(agent: Agent, connectionId: string): Promise<boolean> {
  const connection = await agent.modules.didcomm.connections.getById(connectionId)
  if (connection.outOfBandId) {
    const oob = await agent.modules.didcomm.oob.findById(connection.outOfBandId)
    if (oob?.outOfBandInvitation?.goalCode?.startsWith('relationship.credential')) return true
  }
  const relationships = await agent.dependencyManager.resolve(RelationshipDidRepository).getAll(agent.context)
  return relationships.some((r) => r.connectionId === connectionId)
}

export async function recordWitnessSessionConnection(
  agent: Agent,
  relationshipConnectionId: string,
  witnessConnectionId: string
): Promise<void> {
  const connection = await agent.modules.didcomm.connections.getById(relationshipConnectionId)
  connection.metadata.set(WITNESS_SESSION_METADATA, { witnessConnectionId })
  await agent.dependencyManager.resolve(DidCommConnectionRepository).update(agent.context, connection)
}

export async function isFromOurWitness(
  agent: Agent,
  offerConnectionId: string | undefined,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  credential: any
): Promise<boolean> {
  try {
    const subject = Array.isArray(credential?.credentialSubject)
      ? credential.credentialSubject[0]
      : credential?.credentialSubject
    if (!offerConnectionId || !subject?.id) return false
    const relationships = await agent.dependencyManager
      .resolve(RelationshipDidRepository)
      .findByQuery(agent.context, { counterpartyRelationshipDid: subject.id })
    for (const relationship of relationships) {
      if (!relationship.connectionId) continue
      const connection = await agent.modules.didcomm.connections.getById(relationship.connectionId)
      const session = connection.metadata.get(WITNESS_SESSION_METADATA) as { witnessConnectionId?: string } | null
      if (session?.witnessConnectionId === offerConnectionId) return true
    }
    return false
  } catch (error) {
    agent.config.logger.warn(
      `${LOG_PREFIX} could not tell where a witness offer came from: ${(error as Error).message}`
    )
    return false
  }
}
