/**
 * The approval screens' words, in English, French and Brazilian Portuguese. Here, not in the localization files,
 * as the HCP screens keep theirs (connected-agents/hcp/copy.ts). Words the app already has ("Approve", "Decline",
 * "Done", "Try again", "Answer by") come from the localization files instead.
 *
 * The English is from the drawings Alberto approved. Every French and Portuguese string is PROPOSED: each needs a
 * native reader's approval before it moves into the localization files.
 *
 * @module trust-tasks/vtcApprover/screens/copy
 */
import { brand } from '@keyring/brand'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

import type { ActionSentenceKey } from './actionWords'
import type { RefusalKey } from './resultOf'

export type ApprovalCopyLanguage = 'en' | 'fr' | 'ptBr'

/**
 * The page on a community's website where a person's approver devices are listed and removed, as the website names it
 * (upstream admin console, `docs/03-vtc/admin-access.md` 3.1a). Quoted, not translated, since it is the website's own
 * name; kept here alone, so a rename upstream is one line. Filled into `{page}` wherever it appears.
 */
export const WEBSITE_APPROVER_DEVICES_PAGE = 'My passkeys › Approver devices'

/** Setting up approvals, Approvals on this phone, and adding another device. */
export type SetupCopyKey =
  | 'setupTitle'
  | 'setupStaysTitle'
  | 'setupAfterSetup'
  | 'setupLostPhone'
  | 'setupAddAnotherLong'
  | 'setupAddAnotherShort'
  | 'setupInviteLink'
  | 'setupClaimCode'
  | 'setupWhoSends'
  | 'setupNoInvite'
  | 'setupJustMadeAdmin'
  | 'setupBadLink'
  | 'setupNoClaimCode'
  | 'setupWarningsTitle'
  | 'setupWarningPasskeys'
  | 'setupWarningFaceId'
  | 'setupFaceIdReason'
  | 'setupSettingUp'
  | 'setupSettingUpHow'
  | 'setupDoneTitle'
  | 'setupDoneBody'
  | 'setupDoneNext'
  | 'setupNotSetUp'
  | 'setupCodeWrong'
  | 'setupCodeWrongOneTry'
  | 'setupCodeWrongTries'
  | 'setupInviteExpired'
  | 'setupInviteVoided'
  | 'setupTooMany'
  | 'setupTookTooLong'
  | 'setupMayHaveFinished'
  | 'setupAskNewInvite'
  | 'checkNow'
  | 'checkingWith'
  | 'onPhoneTitle'
  | 'onPhoneApproves'
  | 'onPhoneFor'
  | 'onPhoneDoesNotApprove'
  | 'onPhoneStatusApproves'
  | 'onPhoneOff'
  | 'onPhoneAdminNudge'
  | 'onPhoneSetUp'
  | 'devicesTitle'
  | 'devicesCount'
  | 'devicesUpToFive'
  | 'devicesRemoveOnWebsite'
  | 'addAnotherWhy'
  | 'addAnotherNotAPerson'
  | 'addAnotherPluginHint'
  | 'addAnotherPhoneHint'
  | 'addAnotherFull'
  | 'pluginTitle'
  | 'pluginStepSignIn'
  | 'pluginStepAdd'
  | 'pluginStepScan'
  | 'scanNotStepUp'
  | 'pluginGoBack'
  | 'pluginNowApproves'
  | 'phoneTitle'
  | 'phoneStepOpen'
  | 'phoneStepInvite'
  | 'phoneStepSetUp'

export type ApprovalCopyKey =
  | 'approveTitle'
  | 'community'
  | 'forIdentity'
  | 'whatItDoes'
  | 'cantDescribe'
  | 'approveOnlyIfKnown'
  | 'everyPart'
  | 'marksNote'
  | 'communitySays'
  | 'theirWords'
  | 'faceIdNote'
  | 'markTurnsAround'
  | 'markHidden'
  | ActionSentenceKey
  | 'resultApproved'
  | 'resultDeclined'
  | 'resultMayHaveGone'
  | 'resultDontApproveAgain'
  | 'resultNotApproved'
  | 'resultNothingSent'
  | 'resultUnknownCommunity'
  | 'resultLinksUnread'
  | 'startAgain'
  | 'setUpAgain'
  | RefusalKey
  | SetupCopyKey

type Words = Record<ApprovalCopyLanguage, string>

const COPY: Record<ApprovalCopyKey, Words> = {
  approveTitle: { en: 'Approve a request', fr: 'Approuver une demande', ptBr: 'Aprovar uma solicitação' },
  community: { en: 'Community', fr: 'Communauté', ptBr: 'Comunidade' },
  forIdentity: { en: 'For your identity', fr: 'Pour votre identité', ptBr: 'Para sua identidade' },
  whatItDoes: { en: 'What it will do', fr: 'Ce que cela fera', ptBr: 'O que isso fará' },
  cantDescribe: {
    en: `${brand.identity.appName} can't describe this. Here is all of it, exactly as sent.`,
    fr: `${brand.identity.appName} ne peut pas décrire ceci. Le voici en entier, tel qu'il a été envoyé.`,
    ptBr: `O ${brand.identity.appName} não consegue descrever isto. Aqui está tudo, exatamente como foi enviado.`,
  },
  approveOnlyIfKnown: {
    en: 'Approve only if you know why it was asked.',
    fr: 'Approuvez seulement si vous savez pourquoi on vous le demande.',
    ptBr: 'Aprove somente se você souber por que foi pedido.',
  },
  everyPart: { en: 'Every part of the action', fr: "Chaque partie de l'action", ptBr: 'Cada parte da ação' },
  marksNote: {
    en: 'Orange marks show hidden characters, and ones that turn text around.',
    fr: 'Les marques orange signalent les caractères cachés et ceux qui inversent le texte.',
    ptBr: 'As marcas laranja mostram caracteres ocultos e os que invertem o texto.',
  },
  communitySays: { en: '{community} says:', fr: '{community} dit :', ptBr: '{community} diz:' },
  theirWords: {
    en: `These are their words, not ${brand.identity.appName}'s.`,
    fr: `Ce sont leurs mots, pas ceux de ${brand.identity.appName}.`,
    ptBr: `Estas são as palavras deles, não do ${brand.identity.appName}.`,
  },
  faceIdNote: {
    en: 'Approve asks for Face ID.',
    fr: 'Approuver demande Face ID.',
    ptBr: 'Aprovar pede o Face ID.',
  },
  markTurnsAround: { en: 'turns text around', fr: 'inverse le texte', ptBr: 'inverte o texto' },
  markHidden: { en: 'hidden character', fr: 'caractère caché', ptBr: 'caractere oculto' },

  actionMakeRole: {
    en: 'Make {subject} a {role}.',
    fr: 'Donner à {subject} le rôle {role}.',
    ptBr: 'Dar a {subject} o papel {role}.',
  },
  actionMoveRole: {
    en: 'Move {subject} from {fromRole} to {toRole}.',
    fr: 'Faire passer {subject} de {fromRole} à {toRole}.',
    ptBr: 'Mudar {subject} de {fromRole} para {toRole}.',
  },
  actionRevoke: {
    en: "Remove {subject}'s access.",
    fr: "Retirer l'accès de {subject}.",
    ptBr: 'Remover o acesso de {subject}.',
  },
  actionRemoveAdmin: {
    en: 'Remove {subject} as an administrator of the community.',
    fr: 'Retirer {subject} des administrateurs de la communauté.',
    ptBr: 'Remover {subject} como administrador da comunidade.',
  },
  // The English is Alberto's choice for this action. The French and Portuguese are PROPOSED.
  actionAddApprover: {
    en: 'Add a device that approves for {identity}.',
    fr: 'Ajouter un appareil qui approuve pour {identity}.',
    ptBr: 'Adicionar um dispositivo que aprova por {identity}.',
  },

  resultApproved: {
    en: '{community} got your yes.',
    fr: '{community} a reçu votre oui.',
    ptBr: '{community} recebeu seu sim.',
  },
  resultDeclined: {
    en: 'You said no. {community} was told.',
    fr: 'Vous avez dit non. {community} en a été informée.',
    ptBr: 'Você disse não. {community} foi avisada.',
  },
  resultMayHaveGone: {
    en: 'This may have gone through. Check the website.',
    fr: 'Cela a peut-être abouti. Vérifiez sur le site.',
    ptBr: 'Isso pode ter dado certo. Confira no site.',
  },
  resultDontApproveAgain: {
    en: "Don't approve it again from here.",
    fr: "Ne l'approuvez pas à nouveau d'ici.",
    ptBr: 'Não aprove de novo por aqui.',
  },
  resultNotApproved: { en: 'Not approved', fr: 'Non approuvé', ptBr: 'Não aprovado' },
  resultNothingSent: { en: 'Nothing was sent.', fr: "Rien n'a été envoyé.", ptBr: 'Nada foi enviado.' },
  resultUnknownCommunity: {
    en: `${brand.identity.appName} doesn't know this community.`,
    fr: `${brand.identity.appName} ne connaît pas cette communauté.`,
    ptBr: `O ${brand.identity.appName} não conhece esta comunidade.`,
  },
  resultLinksUnread: {
    en: `${brand.identity.appName} couldn't read your saved links.`,
    fr: `${brand.identity.appName} n'a pas pu lire vos liens enregistrés.`,
    ptBr: `O ${brand.identity.appName} não conseguiu ler seus vínculos salvos.`,
  },
  startAgain: { en: 'Start again', fr: 'Recommencer', ptBr: 'Começar de novo' },
  setUpAgain: {
    en: 'Set up approvals again',
    fr: 'Configurer à nouveau les approbations',
    ptBr: 'Configurar as aprovações de novo',
  },

  refusalExpired: {
    en: 'This request has expired.',
    fr: 'Cette demande a expiré.',
    ptBr: 'Esta solicitação expirou.',
  },
  refusalOtherIdentity: {
    en: "This request isn't for your identity.",
    fr: "Cette demande n'est pas pour votre identité.",
    ptBr: 'Esta solicitação não é para sua identidade.',
  },
  refusalMismatch: {
    en: "This request doesn't match what was shown.",
    fr: 'Cette demande ne correspond pas à ce qui a été affiché.',
    ptBr: 'Esta solicitação não corresponde ao que foi mostrado.',
  },
  refusalClock: {
    en: "Your phone's clock is off. Set it to automatic and try again.",
    fr: "L'horloge de votre téléphone est décalée. Réglez-la sur automatique et réessayez.",
    ptBr: 'O relógio do seu telefone está errado. Deixe no automático e tente de novo.',
  },
  refusalIphoneOnly: {
    en: 'Approvals only work on an iPhone.',
    fr: 'Les approbations ne fonctionnent que sur un iPhone.',
    ptBr: 'As aprovações só funcionam em um iPhone.',
  },
  refusalKeyLost: {
    en: "Face ID changed, so this phone's approval key stopped working. Set up approvals again.",
    fr: "Face ID a changé : la clé d'approbation de ce téléphone ne fonctionne plus. Configurez à nouveau les approbations.",
    ptBr: 'O Face ID mudou, então a chave de aprovação deste telefone parou de funcionar. Configure as aprovações de novo.',
  },
  refusalLocked: {
    en: 'The wallet was locked. Start again.',
    fr: 'Le portefeuille a été verrouillé. Recommencez.',
    ptBr: 'A carteira foi bloqueada. Comece de novo.',
  },
  refusalAgentRefused: {
    en: "Your agent didn't let this phone in.",
    fr: "Votre agent n'a pas laissé entrer ce téléphone.",
    ptBr: 'Seu agente não deixou este telefone entrar.',
  },
  refusalAgentUnreachable: {
    en: "Your agent couldn't be reached.",
    fr: "Votre agent n'a pas pu être joint.",
    ptBr: 'Não foi possível falar com seu agente.',
  },
  refusalAgentLeaving: {
    en: 'Your agent is being unlinked.',
    fr: 'Votre agent est en cours de dissociation.',
    ptBr: 'Seu agente está sendo desvinculado.',
  },
  refusalAgentNeedsUpdate: {
    en: 'Your agent needs an update.',
    fr: 'Votre agent doit être mis à jour.',
    ptBr: 'Seu agente precisa de uma atualização.',
  },
  refusalCommunityUnread: {
    en: `${brand.identity.appName} couldn't read the community's details.`,
    fr: `${brand.identity.appName} n'a pas pu lire les informations de la communauté.`,
    ptBr: `O ${brand.identity.appName} não conseguiu ler os dados da comunidade.`,
  },
  refusalNotAccepted: {
    en: "{community} didn't accept it.",
    fr: "{community} ne l'a pas accepté.",
    ptBr: '{community} não aceitou.',
  },
  refusalOther: {
    en: `${brand.identity.appName} couldn't finish this. Nothing was approved.`,
    fr: `${brand.identity.appName} n'a pas pu terminer. Rien n'a été approuvé.`,
    ptBr: `O ${brand.identity.appName} não conseguiu terminar. Nada foi aprovado.`,
  },

  // Setting up approvals, Approvals on this phone, and adding another device. The English marked "drawing" is from
  // the drawings Alberto approved (12-04), and setupWhoSends is his 12-26 sentence; every other English string here,
  // and all the French and Portuguese, is PROPOSED.
  setupTitle: { en: 'Set up approvals', fr: 'Configurer les approbations', ptBr: 'Configurar as aprovações' }, // drawing
  setupStaysTitle: {
    en: 'Approvals stay on this phone',
    fr: 'Les approbations restent sur ce téléphone',
    ptBr: 'As aprovações ficam neste telefone',
  }, // drawing
  setupAfterSetup: {
    en: 'After setup, this phone approves admin actions for {identity} at {community}.',
    fr: "Après la configuration, ce téléphone approuve les actions d'administration de {identity} dans {community}.",
    ptBr: 'Depois da configuração, este telefone aprova as ações de administração de {identity} em {community}.',
  }, // drawing
  setupLostPhone: {
    en: "If you lose this phone, it can't approve any more.",
    fr: 'Si vous perdez ce téléphone, il ne peut plus approuver.',
    ptBr: 'Se você perder este telefone, ele não poderá mais aprovar.',
  }, // drawing
  setupAddAnotherLong: {
    en: "After setup, add another device too, such as the browser plugin or another phone, so a lost phone doesn't lock you out.",
    fr: "Après la configuration, ajoutez aussi un autre appareil, comme le module du navigateur ou un autre téléphone, pour qu'un téléphone perdu ne vous bloque pas.",
    ptBr: 'Depois da configuração, adicione também outro dispositivo, como o plugin do navegador ou outro telefone, para que um telefone perdido não deixe você sem acesso.',
  },
  setupAddAnotherShort: {
    en: 'After setup, add another device too.',
    fr: 'Après la configuration, ajoutez aussi un autre appareil.',
    ptBr: 'Depois da configuração, adicione também outro dispositivo.',
  },
  setupInviteLink: { en: 'Invite link', fr: "Lien d'invitation", ptBr: 'Link de convite' }, // drawing
  setupClaimCode: { en: 'Claim code', fr: 'Code de réclamation', ptBr: 'Código de resgate' }, // drawing
  setupWhoSends: {
    en: 'An admin of {community} sends you both, separately.',
    fr: 'Un administrateur de {community} vous envoie les deux, séparément.',
    ptBr: 'Um administrador de {community} envia os dois para você, separadamente.',
  },
  setupNoInvite: {
    en: 'No invite yet? Ask another admin of {community}. Nobody can invite themselves.',
    fr: "Pas encore d'invitation ? Demandez à un autre administrateur de {community}. Personne ne peut s'inviter soi-même.",
    ptBr: 'Ainda sem convite? Peça a outro administrador de {community}. Ninguém pode convidar a si mesmo.',
  },
  setupJustMadeAdmin: {
    en: 'Just made an admin? The admin who made you one has your invite.',
    fr: "Vous venez d'être nommé administrateur ? L'administrateur qui vous a nommé a votre invitation.",
    ptBr: 'Acabou de virar administrador? O administrador que fez isso tem o seu convite.',
  },
  setupBadLink: {
    en: "This isn't an invite link from {community}'s website. Check you copied the whole link.",
    fr: "Ce n'est pas un lien d'invitation du site de {community}. Vérifiez que vous avez copié le lien en entier.",
    ptBr: 'Este não é um link de convite do site de {community}. Confira se você copiou o link inteiro.',
  },
  setupNoClaimCode: {
    en: 'Type the claim code too.',
    fr: 'Saisissez aussi le code de réclamation.',
    ptBr: 'Digite também o código de resgate.',
  },
  setupWarningsTitle: {
    en: 'Before you set up approvals',
    fr: 'Avant de configurer les approbations',
    ptBr: 'Antes de configurar as aprovações',
  }, // drawing
  setupWarningPasskeys: {
    en: 'Your passkeys will no longer approve admin actions here.',
    fr: "Vos clés d'accès n'approuveront plus les actions d'administration ici.",
    ptBr: 'Suas chaves de acesso não vão mais aprovar ações de administração aqui.',
  }, // drawing
  setupWarningFaceId: {
    en: 'If you change your Face ID, this approval stops working.',
    fr: 'Si vous changez votre Face ID, cette approbation cesse de fonctionner.',
    ptBr: 'Se você mudar seu Face ID, esta aprovação para de funcionar.',
  }, // drawing
  setupFaceIdReason: {
    en: 'Set up approvals for {identity} at {community}',
    fr: 'Configurer les approbations pour {identity} dans {community}',
    ptBr: 'Configurar as aprovações para {identity} em {community}',
  },
  setupSettingUp: {
    en: 'Setting up approvals…',
    fr: 'Configuration des approbations…',
    ptBr: 'Configurando as aprovações…',
  },
  setupSettingUpHow: {
    en: "Your agent signs as {identity}, then this phone's new approval key signs with Face ID.",
    fr: "Votre agent signe en tant que {identity}, puis la nouvelle clé d'approbation de ce téléphone signe avec Face ID.",
    ptBr: 'Seu agente assina como {identity}, depois a nova chave de aprovação deste telefone assina com o Face ID.',
  },
  setupDoneTitle: {
    en: 'This phone now approves',
    fr: 'Ce téléphone approuve désormais',
    ptBr: 'Este telefone agora aprova',
  }, // drawing
  setupDoneBody: {
    en: 'When {community} asks for an admin action, open its link and approve it here.',
    fr: "Quand {community} demande une action d'administration, ouvrez son lien et approuvez-la ici.",
    ptBr: 'Quando {community} pedir uma ação de administração, abra o link e aprove aqui.',
  }, // drawing
  setupDoneNext: {
    en: "Next, add another device, so a lost phone doesn't lock you out.",
    fr: "Ensuite, ajoutez un autre appareil, pour qu'un téléphone perdu ne vous bloque pas.",
    ptBr: 'Em seguida, adicione outro dispositivo, para que um telefone perdido não deixe você sem acesso.',
  },
  setupNotSetUp: { en: 'Not set up', fr: 'Non configuré', ptBr: 'Não configurado' },
  setupCodeWrong: {
    en: 'That claim code is wrong.',
    fr: 'Ce code de réclamation est incorrect.',
    ptBr: 'Esse código de resgate está errado.',
  },
  setupCodeWrongOneTry: {
    en: 'That claim code is wrong. 1 try left.',
    fr: 'Ce code de réclamation est incorrect. Il reste 1 essai.',
    ptBr: 'Esse código de resgate está errado. Resta 1 tentativa.',
  },
  setupCodeWrongTries: {
    en: 'That claim code is wrong. {count} tries left.',
    fr: 'Ce code de réclamation est incorrect. Il reste {count} essais.',
    ptBr: 'Esse código de resgate está errado. Restam {count} tentativas.',
  },
  setupInviteExpired: {
    en: 'This invite has expired. Ask an admin of {community} for a new one.',
    fr: 'Cette invitation a expiré. Demandez-en une nouvelle à un administrateur de {community}.',
    ptBr: 'Este convite expirou. Peça um novo a um administrador de {community}.',
  },
  setupInviteVoided: {
    en: "The claim code was wrong five times, so this invite can't be used any more. Ask an admin of {community} for a new one.",
    fr: 'Le code de réclamation a été faux cinq fois : cette invitation ne peut plus servir. Demandez-en une nouvelle à un administrateur de {community}.',
    ptBr: 'O código de resgate estava errado cinco vezes, então este convite não pode mais ser usado. Peça um novo a um administrador de {community}.',
  },
  setupTooMany: {
    en: 'Five devices already approve for you at {community}, the most it allows. Remove one on its website, under {page}, then try again.',
    fr: 'Cinq appareils approuvent déjà pour vous dans {community}, le maximum autorisé. Retirez-en un sur son site, dans {page}, puis réessayez.',
    ptBr: 'Cinco dispositivos já aprovam por você em {community}, o máximo permitido. Remova um no site, em {page}, e tente de novo.',
  },
  setupTookTooLong: {
    en: 'Setup took too long, so it stopped.',
    fr: 'La configuration a pris trop de temps, elle a donc été arrêtée.',
    ptBr: 'A configuração demorou demais, então parou.',
  },
  setupMayHaveFinished: {
    en: `Setup may have finished. ${brand.identity.appName} checks with {community} when you open Approvals on this phone.`,
    fr: `La configuration est peut-être terminée. ${brand.identity.appName} vérifie auprès de {community} quand vous ouvrez Approbations sur ce téléphone.`,
    ptBr: `A configuração pode ter terminado. O ${brand.identity.appName} confere com {community} quando você abre Aprovações neste telefone.`,
  },
  setupAskNewInvite: {
    en: 'Ask an admin of {community} for a new invite, or try again later.',
    fr: 'Demandez une nouvelle invitation à un administrateur de {community}, ou réessayez plus tard.',
    ptBr: 'Peça um novo convite a um administrador de {community}, ou tente de novo mais tarde.',
  },
  checkNow: { en: 'Check now', fr: 'Vérifier maintenant', ptBr: 'Verificar agora' },
  checkingWith: {
    en: 'Checking with {community}…',
    fr: 'Vérification auprès de {community}…',
    ptBr: 'Conferindo com {community}…',
  },

  onPhoneTitle: {
    en: 'Approvals on this phone',
    fr: 'Approbations sur ce téléphone',
    ptBr: 'Aprovações neste telefone',
  }, // drawing
  onPhoneApproves: {
    en: 'This phone approves admin actions here.',
    fr: "Ce téléphone approuve les actions d'administration ici.",
    ptBr: 'Este telefone aprova as ações de administração aqui.',
  }, // drawing
  onPhoneFor: {
    en: 'For {identity} at {community}. Approving asks for Face ID.',
    fr: 'Pour {identity} dans {community}. Approuver demande Face ID.',
    ptBr: 'Para {identity} em {community}. Aprovar pede o Face ID.',
  }, // drawing
  onPhoneDoesNotApprove: {
    en: "This phone doesn't approve admin actions here.",
    fr: "Ce téléphone n'approuve pas les actions d'administration ici.",
    ptBr: 'Este telefone não aprova ações de administração aqui.',
  }, // drawing
  onPhoneStatusApproves: { en: 'This phone approves', fr: 'Ce téléphone approuve', ptBr: 'Este telefone aprova' },
  onPhoneOff: {
    en: 'Approvals on this phone are switched off.',
    fr: 'Les approbations sur ce téléphone sont désactivées.',
    ptBr: 'As aprovações neste telefone estão desativadas.',
  },
  onPhoneAdminNudge: {
    en: "As an admin, some actions on {community}'s website need a second check from you. Set up this phone to give it.",
    fr: "En tant qu'administrateur, certaines actions sur le site de {community} demandent une seconde vérification de votre part. Configurez ce téléphone pour la donner.",
    ptBr: 'Como administrador, algumas ações no site de {community} precisam de uma segunda confirmação sua. Configure este telefone para dá-la.',
  },
  onPhoneSetUp: { en: 'Set up', fr: 'Configurer', ptBr: 'Configurar' },

  devicesTitle: {
    en: 'Your devices that approve here',
    fr: 'Vos appareils qui approuvent ici',
    ptBr: 'Seus dispositivos que aprovam aqui',
  },
  devicesCount: { en: '{count} of 5', fr: '{count} sur 5', ptBr: '{count} de 5' },
  devicesUpToFive: {
    en: 'Up to five of your own devices can approve for you at {community}.',
    fr: "Jusqu'à cinq de vos propres appareils peuvent approuver pour vous dans {community}.",
    ptBr: 'Até cinco dos seus próprios dispositivos podem aprovar por você em {community}.',
  },
  devicesRemoveOnWebsite: {
    en: "To remove one, use {community}'s website for now.",
    fr: 'Pour en retirer un, utilisez pour le moment le site de {community}.',
    ptBr: 'Para remover um, use por enquanto o site de {community}.',
  },
  addAnotherWhy: {
    en: 'Add another of your own devices, so you can still approve admin actions if you lose this phone.',
    fr: "Ajoutez un autre de vos appareils, pour pouvoir encore approuver les actions d'administration si vous perdez ce téléphone.",
    ptBr: 'Adicione outro dispositivo seu, para ainda poder aprovar ações de administração se perder este telefone.',
  },
  addAnotherNotAPerson: {
    en: 'This is for your devices, not for another person. Other admins approve on their own devices.',
    fr: "C'est pour vos appareils, pas pour une autre personne. Les autres administrateurs approuvent sur leurs propres appareils.",
    ptBr: 'Isto é para os seus dispositivos, não para outra pessoa. Os outros administradores aprovam nos próprios dispositivos.',
  },
  addAnotherPluginHint: {
    en: "On a computer, with {community}'s website",
    fr: 'Sur un ordinateur, avec le site de {community}',
    ptBr: 'Em um computador, com o site de {community}',
  },
  addAnotherPhoneHint: {
    en: 'Another phone linked to your agent',
    fr: 'Un autre téléphone lié à votre agent',
    ptBr: 'Outro telefone vinculado ao seu agente',
  },
  addAnotherFull: {
    en: 'Five devices already approve for you here, the most {community} allows. Remove one on its website first.',
    fr: "Cinq appareils approuvent déjà pour vous ici, le maximum autorisé par {community}. Retirez-en d'abord un sur son site.",
    ptBr: 'Cinco dispositivos já aprovam por você aqui, o máximo que {community} permite. Remova um no site primeiro.',
  },
  pluginTitle: {
    en: 'Add the browser plugin',
    fr: 'Ajouter le module du navigateur',
    ptBr: 'Adicionar o plugin do navegador',
  },
  pluginStepSignIn: {
    en: "On your computer, open {community}'s website and sign in with the browser plugin as {identity}.",
    fr: 'Sur votre ordinateur, ouvrez le site de {community} et connectez-vous avec le module du navigateur en tant que {identity}.',
    ptBr: 'No seu computador, abra o site de {community} e entre com o plugin do navegador como {identity}.',
  },
  pluginStepAdd: {
    en: 'Go to {page}, and add this browser.',
    fr: 'Allez dans {page}, et ajoutez ce navigateur.',
    ptBr: 'Vá até {page} e adicione este navegador.',
  },
  pluginStepScan: {
    en: 'The website shows a code. Scan it with this phone, and approve.',
    fr: 'Le site affiche un code. Scannez-le avec ce téléphone, puis approuvez.',
    ptBr: 'O site mostra um código. Leia com este telefone e aprove.',
  },
  scanNotStepUp: {
    en: "This isn't a step-up code from {community}'s website.",
    fr: "Ce n'est pas un code de vérification du site de {community}.",
    ptBr: 'Este não é um código de confirmação do site de {community}.',
  },
  pluginGoBack: {
    en: 'Go back to the website to finish.',
    fr: 'Retournez sur le site pour terminer.',
    ptBr: 'Volte ao site para terminar.',
  },
  pluginNowApproves: {
    en: 'Your browser plugin now approves for you here too.',
    fr: 'Votre module du navigateur approuve désormais aussi pour vous ici.',
    ptBr: 'Seu plugin do navegador agora também aprova por você aqui.',
  },
  phoneTitle: { en: 'Add another phone', fr: 'Ajouter un autre téléphone', ptBr: 'Adicionar outro telefone' },
  phoneStepOpen: {
    en: `On the other phone, open ${brand.identity.appName}. It must be linked to your agent: see My devices.`,
    fr: `Sur l'autre téléphone, ouvrez ${brand.identity.appName}. Il doit être lié à votre agent : voir Mes appareils.`,
    ptBr: `No outro telefone, abra o ${brand.identity.appName}. Ele precisa estar vinculado ao seu agente: veja Meus dispositivos.`,
  },
  phoneStepInvite: {
    en: 'Ask an admin of {community} for a new invite for that phone.',
    fr: 'Demandez à un administrateur de {community} une nouvelle invitation pour ce téléphone.',
    ptBr: 'Peça a um administrador de {community} um novo convite para esse telefone.',
  },
  phoneStepSetUp: {
    en: 'On the other phone, open {community}, then Approvals on this phone, then Set up approvals.',
    fr: "Sur l'autre téléphone, ouvrez {community}, puis Approbations sur ce téléphone, puis Configurer les approbations.",
    ptBr: 'No outro telefone, abra {community}, depois Aprovações neste telefone, depois Configurar as aprovações.',
  },
}

const PLACEHOLDER = /\{(\w+)\}/g

/**
 * One string, with its `{name}` parts filled from `params`. `{page}` is the website's approver devices page unless
 * `params` names another. A part with no value stays as written.
 */
export function approvalText(
  key: ApprovalCopyKey,
  lang: ApprovalCopyLanguage,
  params: Record<string, string> = {}
): string {
  const filled: Record<string, string> = { page: WEBSITE_APPROVER_DEVICES_PAGE, ...params }
  return COPY[key][lang].replace(PLACEHOLDER, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(filled, name) ? filled[name] : whole
  )
}

/** The copy language for an i18next language tag: `fr*` → `fr`, `pt*` → `ptBr`, anything else → `en`. */
export function approvalLanguageOf(language: string): ApprovalCopyLanguage {
  const tag = (language ?? '').toLowerCase()
  if (tag.startsWith('fr')) return 'fr'
  if (tag.startsWith('pt')) return 'ptBr'
  return 'en'
}

/** `approvalText` in the language the app is showing. */
export function useApprovalCopy(): (key: ApprovalCopyKey, params?: Record<string, string>) => string {
  const { i18n } = useTranslation()
  const lang = approvalLanguageOf(i18n?.language ?? 'en')
  return useCallback((key: ApprovalCopyKey, params?: Record<string, string>) => approvalText(key, lang, params), [lang])
}
