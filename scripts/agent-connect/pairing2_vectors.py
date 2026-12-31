#!/usr/bin/env python3
"""Vectors for pairing 2.0: the agent-connect 0.3 code, the commitment, the number and the six signed messages.

docs/plans/agent-connect-plan/2026-12-29-bam-2.md. Keyring publishes the file as
packages/core/src/modules/connected-agents/vectors/pairing-2.json; the program that shows the code copies it unchanged.

TEST KEYS ONLY. Every key below comes from a fixed, public seed, so anyone can sign with it. Never use one outside a test.

Independent of both implementations, as pairing_vectors.py is: its Ed25519 (RFC 8032's reference code), JCS and
base58btc are reused from control_message_vectors.py. Deterministic: running it again writes the same file.

    python3 scripts/agent-connect/pairing2_vectors.py > \\
        packages/core/src/modules/connected-agents/vectors/pairing-2.json
"""

import base64
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from control_message_vectors import b58encode, did_key, jcs, secret_to_public, sign, verify  # noqa: E402


def test_seed(label):
    return hashlib.sha256(("keyring agent-connect pairing 2.0 vectors, test keys only: " + label).encode()).digest()


KEYS = {name: test_seed(name) for name in ("program", "claimant", "otherProgram", "otherClaimant", "secondLogin")}
DIDS = {name: did_key(secret_to_public(s)) for name, s in KEYS.items()}
K_T, K_P = DIDS["program"], DIDS["claimant"]
# The program's key for its second login, where it asks for two.
K_2 = DIDS["secondLogin"]

HOST = "mb.example"
REQUEST_ID = "Q7m2X9k4Lr8Vd1nT3pW6sA"
OTHER_REQUEST_ID = "J5b8Nq2Zt6Hc9Rw1Ym4UeD"
EXP = 1798545900
ISSUED = "2026-12-29T12:00:00Z"
LINK_HOST = "https://link.trustoverip.org/t"
FLOW_PATH = "/vti/flow/agent-connect/"
MAX_LINK_BYTES = 251
PROOF = {"type": "DataIntegrityProof", "cryptosuite": "eddsa-jcs-2022", "proofPurpose": "assertionMethod"}


def b64u(data):
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def random_value(label):
    return b64u(hashlib.sha256(("pairing 2.0 vectors, not random: " + label).encode()).digest())


VALUE = random_value("value")
SHARE = random_value("share")


# --- The commitment and the number. Everything that says what goes into them is in this block. ----------------------

COMMITMENT_LABEL = "keyring/agent/pairing-commitment/2"
NUMBER_LABEL = "keyring/agent/pairing-number/2"


def strings_digest(parts):
    """SHA-256 over the UTF-8 of JSON.stringify of an array of strings."""
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).digest()


def commitment(request_id, k_t, k_p, value):
    return b64u(strings_digest([COMMITMENT_LABEL, request_id, k_t, k_p, value]))


def number(code, k_t, k_p, request_id, value, share):
    digest = strings_digest([NUMBER_LABEL, code, k_t, k_p, request_id, value, share])
    return "%06d" % (int.from_bytes(digest[:8], "big") % 1_000_000)


COMMITMENT_RULES = {
    "hash": "SHA-256 over the UTF-8 of JSON.stringify of an array of strings",
    "commitment": "base64url(hash([%r, requestId, K_t, K_p, value]))" % COMMITMENT_LABEL,
    "number": "the first 8 bytes of hash([%r, the code's exact text, K_t, K_p, requestId, value, share]) as a "
    "big-endian unsigned integer, modulo 1000000, zero-padded to 6 digits" % NUMBER_LABEL,
    "values": "value (the phone's) and share (the program's) are 32 bytes as unpadded base64url",
}

COMMITMENT = commitment(REQUEST_ID, K_T, K_P, VALUE)

# --- The second key's own signature ----------------------------------------------------------------------------------

SECOND_KEY_LABEL = "keyring/agent/pairing-second-key/2"


def second_key_signature(holder, key, type_, request_id=REQUEST_ID, k_t=None, k_p=None):
    """By `holder`'s key, over the UTF-8 of JSON.stringify of strings: that `key` is asked for as `type_`."""
    parts = [SECOND_KEY_LABEL, request_id, k_t or K_T, k_p or K_P, key, type_]
    data = json.dumps(parts, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    signature = sign(KEYS[holder], data)
    assert verify(secret_to_public(KEYS[holder]), data, signature)
    return b64u(signature)

# --- The code --------------------------------------------------------------------------------------------------------


def link(m=HOST, n="Notes%20helper", exp=EXP, k_t=None, request_id=REQUEST_ID, extra=""):
    parts = ["_from=" + (k_t or K_T), "_id=" + request_id, "_exp=%d" % exp, "_type=" + FLOW_PATH + "0.3"]
    for name, value in (("_m", m), ("_n", n)):
        if value is not None:
            parts.append(name + "=" + value)
    return LINK_HOST + "#" + "&".join(parts) + extra


CODE = link()


def codes():
    def padded(size):
        """The code made exactly `size` bytes long by a parameter nobody reads."""
        text = link(extra="&_x=" + "a" * (size - len(CODE.encode()) - len("&_x=")))
        assert len(text.encode()) == size, len(text.encode())
        return text

    def accept(name, text, sender, mediator=HOST):
        assert len(text.encode()) <= MAX_LINK_BYTES, len(text.encode())
        return {"name": name, "link": text, "expect": "accept", "agentName": sender, "mediator": mediator,
                "bytes": len(text.encode())}

    def refuse(name, text, reason):
        return {"name": name, "link": text, "expect": "refuse", "reason": reason}

    return {
        "accept": [
            accept("a code", CODE, "Notes helper"),
            accept("exactly 251 bytes", padded(MAX_LINK_BYTES), "Notes helper"),
        ],
        "refuse": [
            refuse("no _m", link(m=None), "missing-mediator"),
            refuse("no _n", link(n=None), "missing-name"),
            refuse("an empty _n", link(n=""), "missing-name"),
            refuse("_m with a port", link(m="mb.example:443"), "bad-mediator"),
            refuse("one byte longer than 251", padded(MAX_LINK_BYTES + 1), "too-long"),
        ],
    }


def number_case(name, code=CODE, request_id=REQUEST_ID, program="program", claimant="claimant", value=VALUE,
                share_=SHARE):
    k_t, k_p = DIDS[program], DIDS[claimant]
    return {
        "name": name,
        "code": code,
        "requestId": request_id,
        "programKey": k_t,
        "claimant": k_p,
        "value": value,
        "share": share_,
        "commitment": commitment(request_id, k_t, k_p, value),
        "number": number(code, k_t, k_p, request_id, value, share_),
    }


def numbers():
    base = number_case("the code, both keys, the request id and both random values")
    changed = [
        number_case("another name in the code", code=link(n="Notes%20helpex")),
        number_case("another mediator in the code", code=link(m="mb2.example")),
        number_case("a later end in the code", code=link(exp=EXP + 1)),
        number_case("one unread member added to the code", code=link(extra="&_x=1")),
        number_case("another program key", code=link(k_t=DIDS["otherProgram"]), program="otherProgram"),
        number_case("another phone key", claimant="otherClaimant"),
        number_case("another request id", code=link(request_id=OTHER_REQUEST_ID), request_id=OTHER_REQUEST_ID),
        number_case("another phone value", value=random_value("another value")),
        number_case("another program share", share_=random_value("another share")),
    ]
    assert all(c["number"] != base["number"] for c in changed)
    # One with a leading zero, so that nobody drops it.
    i = 0
    while True:
        leading = number_case("a number with a leading zero", share_=random_value("zero %d" % i))
        if leading["number"].startswith("0"):
            break
        i += 1
    return [base, *changed, leading]


# --- The messages ----------------------------------------------------------------------------------------------------


def uuid(n):
    return "urn:uuid:00000000-0000-4000-b000-%012d" % n


def signed(sender, recipient, type_, payload, n, version="2.0", proof=None):
    document = {
        "type": "keyring/agent/%s/%s" % (type_, version),
        "id": uuid(n),
        "issuer": DIDS[sender],
        "recipient": DIDS[recipient],
        "issuedAt": ISSUED,
        "payload": {"version": version, **payload},
    }
    vm = DIDS[sender] + "#" + DIDS[sender][len("did:key:"):]
    config = {**PROOF, **(proof or {}), "created": ISSUED, "verificationMethod": vm}
    data = hashlib.sha256(jcs(config).encode()).digest() + hashlib.sha256(jcs(document).encode()).digest()
    signature = sign(KEYS[sender], data)
    assert verify(secret_to_public(KEYS[sender]), data, signature)
    return {**document, "proof": {**config, "proofValue": "z" + b58encode(signature)}}


def altered(document, **payload):
    """Payload members changed after signing: the proof no longer verifies."""
    return {**document, "payload": {**document["payload"], **payload}}


VTA = "did:webvh:QmVtaScid:vta.example.org"
GRANTER = "did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK"
PERSON = "did:webvh:QmTestPersonScid:community.example:people:test"
UNTIL = "2027-03-29T12:00:00.000Z"
ROOMS = [
    {"roomId": "room-1", "host": "did:webvh:QmTestHostScid:rooms.example", "url": "https://rooms.example/trust-tasks"},
    {"roomId": "room-2", "host": "did:webvh:QmTestHostScid:rooms.example", "url": "https://rooms.example/trust-tasks"},
]
BASE = {"requestId": REQUEST_ID, "claimant": K_P}
PHONE, PROGRAM = ("claimant", "program"), ("program", "claimant")
MATCHED = {**BASE, "vtaDid": VTA, "granterDid": GRANTER}
CHAT_UNTIL = "2026-12-29T16:00:00Z"
CHAT, ROOM = {"type": "chat-memories", "key": K_T}, {"type": "rooms", "key": K_T}
ROOM_2 = {**ROOM, "key": K_2, "signature": second_key_signature("secondLogin", K_2, "rooms")}
CHAT_2 = {**CHAT, "key": K_2, "signature": second_key_signature("secondLogin", K_2, "chat-memories")}
CHAT_GRANT = {"type": "chat-memories", "until": CHAT_UNTIL}
ROOM_GRANT = {"type": "rooms", "until": UNTIL, "person": PERSON, "rooms": ROOMS}
PAYLOADS = {
    "claim": ("pair-claim", PHONE, {**BASE, "replyMediator": HOST, "commitment": COMMITMENT}),
    "share": ("pair-share", PROGRAM, {**BASE, "commitment": COMMITMENT, "share": SHARE}),
    "open": ("pair-open", PHONE, {**BASE, "value": VALUE}),
    "matched": ("pair-matched", PHONE, MATCHED),
    "requestAgentChat": ("pair-request", PROGRAM, {**BASE, "from": "agent", "asks": [CHAT]}),
    "requestAgentRooms": ("pair-request", PROGRAM, {**BASE, "from": "agent", "asks": [ROOM]}),
    "requestAgentBoth": ("pair-request", PROGRAM, {**BASE, "from": "agent", "asks": [CHAT, ROOM_2]}),
    "requestAgentBothOtherOrder": ("pair-request", PROGRAM, {**BASE, "from": "agent", "asks": [ROOM_2, CHAT]}),
    "requestAgentBothRoomsFirstKey": ("pair-request", PROGRAM, {**BASE, "from": "agent", "asks": [CHAT_2, ROOM]}),
    "requestAppRooms": ("pair-request", PROGRAM, {**BASE, "from": "app", "asks": [ROOM]}),
    "approvedChat": ("pair-approved", PHONE, {**BASE, "grants": [CHAT_GRANT]}),
    "approvedRooms": ("pair-approved", PHONE, {**BASE, "grants": [ROOM_GRANT]}),
    "approvedBoth": ("pair-approved", PHONE, {**BASE, "grants": [CHAT_GRANT, ROOM_GRANT]}),
}


def messages():
    n = [0]

    def make(kind, sender=None, recipient=None, version="2.0", proof=None, drop=None, **over):
        type_, (from_, to), payload = PAYLOADS[kind]
        payload = {**payload, **over}
        if drop:
            del payload[drop]
        n[0] += 1
        return signed(sender or from_, recipient or to, type_, payload, n[0], version=version, proof=proof)

    def refuse(name, document, reason):
        return {"name": name, "document": document, "reason": reason}

    def common(kind):
        """The refusals every message has."""
        type_, (from_, to), _ = PAYLOADS[kind]
        other_sender = "otherProgram" if from_ == "program" else "otherClaimant"
        other_recipient = "otherClaimant" if to == "claimant" else "otherProgram"
        return [
            refuse("major 1", make(kind, version="1.0"), "schema"),
            refuse("a higher minor", make(kind, version="2.1"), "schema"),
            refuse("a member 2.0 does not have", make(kind, note="hello"), "schema"),
            refuse("a proof for authentication", make(kind, proof={"proofPurpose": "authentication"}), "proof"),
            refuse("signed by another key", make(kind, sender=other_sender), "issuer"),
            refuse("addressed to another key", make(kind, recipient=other_recipient), "recipient"),
            refuse("another request", make(kind, requestId=OTHER_REQUEST_ID), "request"),
        ]

    valid = {kind: make(kind) for kind in PAYLOADS}
    other = random_value("another value")
    return {
        "valid": valid,
        "refuse": {
            "claim": common("claim") + [
                refuse("no commitment", make("claim", drop="commitment"), "schema"),
                refuse("a commitment of 31 bytes", make("claim", commitment=b64u(b"\x01" * 31)), "schema"),
                refuse("changed after it was signed", altered(make("claim"), commitment=other), "proof"),
                refuse("another mediator than the code's", make("claim", replyMediator="mb2.example"), "mediator"),
            ],
            "share": common("share") + [
                refuse("a share of 31 bytes", make("share", share=b64u(b"\x01" * 31)), "schema"),
                refuse("a share with padding", make("share", share=SHARE + "="), "schema"),
                refuse("changed after it was signed", altered(make("share"), share=other), "proof"),
                refuse("another claimant", make("share", claimant=DIDS["otherClaimant"]), "claimant"),
                refuse("another commitment", make("share", commitment=commitment(REQUEST_ID, K_T, K_P, SHARE)),
                       "commitment"),
            ],
            "open": common("open") + [
                refuse("a value of 31 bytes", make("open", value=b64u(b"\x01" * 31)), "schema"),
                refuse("changed after it was signed", altered(make("open"), value=other), "proof"),
                refuse("a value that does not fit the commitment", make("open", value=other), "commitment"),
            ],
            "matched": common("matched") + [
                refuse("no VTA", make("matched", drop="vtaDid"), "schema"),
                refuse("no administrator", make("matched", drop="granterDid"), "schema"),
                refuse("a VTA with a fragment", make("matched", vtaDid=VTA + "#key-1"), "schema"),
                refuse("changed after it was signed", altered(make("matched"), vtaDid=VTA + "x"), "proof"),
            ],
            # What the phone cannot approve, in whole or in part: an unknown type, version or member anywhere in it.
            "request": common("requestAgentBoth") + [
                refuse("no asker", make("requestAgentBoth", drop="from"), "schema"),
                refuse("an asker nobody defined", make("requestAgentBoth", **{"from": "person"}), "schema"),
                refuse("no asks", make("requestAgentBoth", drop="asks"), "schema"),
                refuse("an empty list of asks", make("requestAgentBoth", asks=[]), "schema"),
                refuse("asks that are not a list", make("requestAgentBoth", asks=CHAT), "schema"),
                refuse("a type nobody defined", make("requestAgentBoth", asks=[{**CHAT, "type": "admin"}]), "schema"),
                refuse("a type nobody defined beside a known one",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "type": "admin"}]), "schema"),
                refuse("a single act beside access",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "type": "act"}]), "schema"),
                refuse("a type in another case", make("requestAgentBoth", asks=[{**ROOM, "type": "Rooms"}]), "schema"),
                refuse("one type twice", make("requestAgentBoth", asks=[ROOM, ROOM_2]), "schema"),
                refuse("one key for two asks", make("requestAgentBoth", asks=[CHAT, ROOM]), "schema"),
                refuse("an ask with no key", make("requestAgentBoth", asks=[{"type": "rooms"}]), "schema"),
                refuse("a key that is not an Ed25519 did:key",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "key": VTA}]), "schema"),
                refuse("a key with a fragment",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "key": K_2 + "#key-1"}]), "schema"),
                refuse("one ask, for another key than the code's",
                       make("requestAgentRooms", asks=[ROOM_2]), "schema"),
                refuse("two asks, neither for the code's key", make("requestAgentBoth", asks=[
                    {**CHAT, "key": DIDS["otherProgram"]}, ROOM_2]), "schema"),
                refuse("the phone's own key", make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "key": K_P}]), "schema"),
                refuse("no signature by the second key",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM, "key": K_2}]), "schema"),
                refuse("a signature beside the code's own key",
                       make("requestAgentRooms", asks=[{**ROOM, "signature": ROOM_2["signature"]}]), "schema"),
                refuse("a signature with padding", make("requestAgentBoth", asks=[
                    CHAT, {**ROOM_2, "signature": ROOM_2["signature"] + "=="}]), "schema"),
                refuse("a swapped second key: another key under the first one's signature",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "key": DIDS["otherProgram"]}]), "key"),
                refuse("the second key signed for by the code's key", make("requestAgentBoth", asks=[
                    CHAT, {**ROOM_2, "signature": second_key_signature("program", K_2, "rooms")}]), "key"),
                refuse("the two keys swapped between the parts", make("requestAgentBoth", asks=[
                    {**CHAT_2, "signature": ROOM_2["signature"]}, ROOM]), "key"),
                refuse("a signature copied from another request", make("requestAgentBoth", asks=[
                    CHAT, {**ROOM_2, "signature": second_key_signature(
                        "secondLogin", K_2, "rooms", request_id=OTHER_REQUEST_ID)}]), "key"),
                refuse("a signature made for another phone", make("requestAgentBoth", asks=[
                    CHAT, {**ROOM_2, "signature": second_key_signature(
                        "secondLogin", K_2, "rooms", k_p=DIDS["otherClaimant"])}]), "key"),
                refuse("a signature made for another code's key", make("requestAgentBoth", asks=[
                    CHAT, {**ROOM_2, "signature": second_key_signature(
                        "secondLogin", K_2, "rooms", k_t=DIDS["otherProgram"])}]), "key"),
                refuse("rooms named by the program",
                       make("requestAgentBoth", asks=[CHAT, {**ROOM_2, "rooms": ["room-1"]}]), "schema"),
                refuse("an end named by the program",
                       make("requestAgentBoth", asks=[{**CHAT, "until": UNTIL}]), "schema"),
                refuse("an app that asks for chat and memories", make("requestAppRooms", asks=[CHAT]), "schema"),
                refuse("the request of an earlier draft",
                       signed("program", "claimant", "pair-request", {**BASE, "request": "agent"}, 200), "schema"),
                refuse("changed after it was signed", altered(make("requestAgentRooms"), asks=[CHAT]), "proof"),
                refuse("another claimant", make("requestAgentBoth", claimant=DIDS["otherClaimant"]), "claimant"),
            ],
            # What a program does not take, whatever it asked for. `outcomes` holds what depends on that.
            "approved": common("approvedBoth") + [
                refuse("no grants", make("approvedBoth", grants=[]), "schema"),
                refuse("a type nobody defined",
                       make("approvedBoth", grants=[{**CHAT_GRANT, "type": "admin"}]), "schema"),
                refuse("one type twice", make("approvedBoth", grants=[CHAT_GRANT, CHAT_GRANT]), "schema"),
                refuse("chat and memories that carry rooms",
                       make("approvedBoth", grants=[{**CHAT_GRANT, "rooms": ROOMS}]), "schema"),
                refuse("chat and memories with no end",
                       make("approvedBoth", grants=[{"type": "chat-memories"}, ROOM_GRANT]), "schema"),
                refuse("rooms with no end", make("approvedBoth", grants=[
                    CHAT_GRANT, {k: v for k, v in ROOM_GRANT.items() if k != "until"}]), "schema"),
                refuse("no rooms", make("approvedBoth", grants=[{**ROOM_GRANT, "rooms": []}]), "schema"),
                refuse("a room server's address that is not https", make("approvedBoth", grants=[
                    {**ROOM_GRANT, "rooms": [{**ROOMS[0], "url": "http://rooms.example/trust-tasks"}]}]), "schema"),
                refuse("changed after it was signed", altered(make("approvedBoth"), grants=[ROOM_GRANT]), "proof"),
            ],
        },
    }


# --- What comes of a request ------------------------------------------------------------------------------------------

# What a program makes of a `pair-approved` that reads well by itself, by what it asked for. It may be given less.


def outcomes():
    def outcome(name, request, grants, n, reason=None):
        type_, (sender, recipient), payload = PAYLOADS[request]
        return {
            "name": name,
            "request": signed(sender, recipient, type_, payload, n),
            "approved": signed("claimant", "program", "pair-approved", {**BASE, "grants": grants}, n + 1),
            **({"expect": "refuse", "reason": reason} if reason else {"expect": "accept"}),
        }

    return [
        outcome("both asked, both given", "requestAgentBoth", [CHAT_GRANT, ROOM_GRANT], 300),
        outcome("both asked, chat and memories given", "requestAgentBoth", [CHAT_GRANT], 302),
        outcome("both asked, rooms given", "requestAgentBoth", [ROOM_GRANT], 304),
        outcome("an agent that asked for rooms alone", "requestAgentRooms", [ROOM_GRANT], 306),
        outcome("another type than was asked", "requestAppRooms", [CHAT_GRANT], 308, "kind"),
        outcome("more than was asked", "requestAgentChat", [CHAT_GRANT, ROOM_GRANT], 310, "kind"),
    ]


# --- One code, one attempt -------------------------------------------------------------------------------------------

# What each side makes of one message after another on one code. `after` is the seconds since the step before.
#   share    the program answers with the one pair-share
#   value    taken: the program shows the number
#   number   taken: the phone asks for the number
#   same     the identical message again: the identical answer, or none
#   ends     another value than the one taken: refused, and the code is dead
#   refused  nothing is answered, shown or changed


def attempts():
    other_value = random_value("another value")
    claim = signed("claimant", "program", "pair-claim", PAYLOADS["claim"][2], 100)
    opened = signed("claimant", "program", "pair-open", PAYLOADS["open"][2], 101)
    share_ = signed("program", "claimant", "pair-share", PAYLOADS["share"][2], 102)
    second_value = signed("claimant", "program", "pair-open", {**BASE, "value": other_value}, 103)
    other_commitment = commitment(REQUEST_ID, K_T, K_P, other_value)
    second_commitment = signed("claimant", "program", "pair-claim",
                               {**PAYLOADS["claim"][2], "commitment": other_commitment}, 104)
    k_o = DIDS["otherClaimant"]
    second_phone = signed("otherClaimant", "program", "pair-claim",
                          {**PAYLOADS["claim"][2], "claimant": k_o,
                           "commitment": commitment(REQUEST_ID, K_T, k_o, other_value)}, 105)
    second_share = signed("program", "claimant", "pair-share",
                          {**PAYLOADS["share"][2], "share": random_value("another share")}, 106)

    def step(document, expect, after=1):
        return {"after": after, "document": document, "expect": expect}

    def case(name, side, *steps):
        return {"name": name, "side": side, **({"answer": share_} if side == "program" else {}), "steps": list(steps)}

    # Changed after it was signed, so not from the key it names: anyone can send one, and it changes nothing.
    unsigned_phone = altered(second_phone, commitment=COMMITMENT)
    unsigned_value = altered(second_value, value=SHARE)
    unsigned_share = altered(second_share, share=VALUE)
    return [
        case("a silent attempt uses up the code", "program",
             step(claim, "share"), step(opened, "refused", after=21), step(second_phone, "refused"),
             step(claim, "refused")),
        case("a second phone ends the code", "program",
             step(claim, "share"), step(second_phone, "ends"), step(opened, "refused"), step(claim, "refused")),
        case("a second commitment by the same phone ends the code", "program",
             step(claim, "share"), step(second_commitment, "ends"), step(opened, "refused")),
        case("a second value ends the code", "program",
             step(claim, "share"), step(opened, "value"), step(claim, "same"), step(opened, "same"),
             step(second_value, "ends"), step(opened, "refused"), step(claim, "refused")),
        case("a second phone after the value ends the code", "program",
             step(claim, "share"), step(opened, "value"), step(second_phone, "ends"), step(opened, "refused")),
        case("a value that does not fit ends the code", "program",
             step(claim, "share"), step(second_value, "ends"), step(opened, "refused"), step(second_phone, "refused")),
        case("a message nobody signed changes nothing", "program",
             step(claim, "share"), step(unsigned_phone, "refused"), step(unsigned_value, "refused"),
             step(opened, "value"), step(unsigned_value, "refused"), step(opened, "same")),
        case("a second share ends the code", "phone",
             step(share_, "number"), step(share_, "same"), step(second_share, "ends"), step(share_, "refused")),
        case("a share nobody signed changes nothing", "phone",
             step(unsigned_share, "refused"), step(share_, "number"), step(unsigned_share, "refused"),
             step(share_, "same")),
    ]


def main():
    out = {
        "description": (
            "Pairing 2.0: the agent-connect 0.3 code, the commitment, the number and the signed messages "
            "keyring/agent/pair-claim, pair-share, pair-open, pair-matched, pair-request and pair-approved at 2.0. TEST KEYS ONLY: "
            "every key comes from a fixed public seed, and no random value here is random. Generated by "
            "scripts/agent-connect/pairing2_vectors.py, independent of both implementations."
        ),
        "version": 1,
        "testKeysOnly": True,
        "rules": {
            "code": "agent-connect 0.3: _from (the program's did:key K_t), _id, _exp (at most 300 s ahead), _type, _m "
            "(mediator host) and _n (name), all required; at most 251 bytes",
            **COMMITMENT_RULES,
            "documents": "type, id, issuer, recipient, issuedAt, payload, with a DataIntegrityProof (eddsa-jcs-2022, "
            "assertionMethod) by the issuer's key. Every payload has version, requestId and claimant, and exactly the "
            "members of its type: pair-claim replyMediator, commitment; pair-share commitment, share; pair-open value; "
            "pair-matched vtaDid, granterDid; pair-request from, asks; pair-approved grants",
            "request": "from is app or agent. asks is a list of one or more, each exactly type and key, and "
            "signature where key is not K_t: type is chat-memories (from an agent only) or rooms, each at most once, in any "
            "order; key is the Ed25519 did:key that login is for, K_t for one of them and another key of the program's for "
            "the other, never the claimant",
            "secondKey": "signature is that other key's Ed25519 signature, as unpadded base64url, over the UTF-8 of "
            "JSON.stringify([%r, requestId, K_t, K_p, key, type])" % SECOND_KEY_LABEL,
            "grants": "one or more of the types asked for, each at most once: what was given, which may be less than "
            "was asked. chat-memories has exactly type and until; rooms has exactly type, until, person and rooms (one "
            "or more, each roomId, host, url). until is RFC 3339 in UTC",
            "attempt": "a code takes one attempt. The first claim that passes uses it, whether or not its value follows "
            "(within 20 s of the share). On either side, any different claim, value or share that is signed "
            "as it should be is refused and ends the code, and so does a value that does not fit the commitment. The "
            "identical message again gets the identical answer. A message that is not signed as it should be changes "
            "nothing",
            "strict": "exactly 2.0 and exactly the listed members: any other type, version or member, "
            "in a list as well, refuses the whole message",
        },
        "reasons": {
            "schema": "not a 2.0 message of its type",
            "proof": "the proof does not verify, or is not an eddsa-jcs-2022 assertionMethod proof",
            "issuer": "a genuine proof by the wrong key",
            "recipient": "addressed to another key",
            "request": "another request than the code's _id",
            "claimant": "names another phone key",
            "commitment": "does not fit the commitment",
            "key": "the second key did not sign for this request, these keys and this part",
            "mediator": "not the code's mediator",
            "kind": "gives a type the program did not ask for",
        },
        "dids": DIDS,
        "codes": codes(),
        "numbers": numbers(),
        "messages": messages(),
        "outcomes": outcomes(),
        "attempts": attempts(),
    }
    json.dump(out, sys.stdout, indent=2, ensure_ascii=False)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
