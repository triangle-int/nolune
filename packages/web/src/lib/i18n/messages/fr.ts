import { isMonthSpan, type Schedule } from '@nolune/core/schedule';
import { listOf, plural } from '../plural';
import type { Messages } from './en';

const p = plural('fr');
const list = listOf('fr');

/** ", Anna" to finish a greeting with, or nothing when there's no name. */
const to = (name: string) => (name ? `, ${name}` : '');

/** By JavaScript's numbers: 0 is Sunday. */
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = [
	'',
	'janvier',
	'février',
	'mars',
	'avril',
	'mai',
	'juin',
	'juillet',
	'août',
	'septembre',
	'octobre',
	'novembre',
	'décembre'
];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** "1er", "15". */
const day = (n: number) => (n === 1 ? '1er' : String(n));
/** "de mars", "d’avril". */
const of = (word: string) => (/^[aeiouéh]/i.test(word) ? `d’${word}` : `de ${word}`);

/** Which days, as a sentence start ("Du lundi au vendredi") and as a tail. */
function days({ days, months }: Schedule): { every: string; on: string } {
	if (days.kind === 'monthDays') {
		const which =
			days.days.length === 1 ? `le ${day(days.days[0])}` : `les ${list(days.days.map(day))}`;
		const text = months
			? `${which}, en ${list(months.map((m) => MONTHS[m]))}`
			: `${which} de chaque mois`;
		return { every: capitalize(text), on: text };
	}
	if (days.kind === 'date') {
		const date = `${day(days.day)} ${MONTHS[days.month]}`;
		return { every: `Chaque année le ${date}`, on: `chaque année le ${date}` };
	}
	let words: { every: string; on: string };
	if (days.kind === 'daily') words = { every: 'Tous les jours', on: '' };
	else if (days.kind === 'weekdays') {
		words = { every: 'Du lundi au vendredi', on: 'du lundi au vendredi' };
	} else if (days.kind === 'weekends') words = { every: 'Le week-end', on: 'le week-end' };
	else if (days.kind === 'weekdayRange') {
		const range = `du ${WEEKDAYS[days.from]} au ${WEEKDAYS[days.to]}`;
		words = { every: capitalize(range), on: range };
	} else {
		// "les lundis et mercredis"
		const which = `les ${list(days.days.map((d) => `${WEEKDAYS[d]}s`))}`;
		words = { every: capitalize(which), on: which };
	}
	if (!months) return words;
	const inMonths = isMonthSpan(months)
		? `${of(MONTHS[months[0]])} à ${MONTHS[months[months.length - 1]]}`
		: `en ${list(months.map((m) => MONTHS[m]))}`;
	return {
		every: `${words.every} ${inMonths}`,
		on: `${words.on || 'tous les jours'} ${inMonths}`
	};
}

function describe(schedule: Schedule): string {
	const when = days(schedule);
	const tail = when.on ? ` ${when.on}` : '';
	const { times } = schedule;
	switch (times.kind) {
		case 'minutes': {
			const every = times.step === 1 ? 'Toutes les minutes' : `Toutes les ${times.step} minutes`;
			if (!times.between) return every + tail;
			return `${every} de ${times.between.from} à ${times.between.to}${tail}`;
		}
		case 'hours': {
			const past = times.minute ? ` à la minute ${times.minute}` : '';
			const every = times.step === 1 ? 'Toutes les heures' : `Toutes les ${times.step} heures`;
			return `${every}${past}${tail}`;
		}
		case 'hourRange':
			return `Toutes les heures de ${times.from} à ${times.to}${tail}`;
		case 'at':
			return `${when.every} à ${list(times.times)}`;
	}
}

const memories = (n: number) => p(n, { one: `${n} souvenir`, other: `${n} souvenirs` });

export const fr: Messages = {
	planUsage: {
		title: 'Abonnement nolune',
		window: '5 heures',
		week: 'Cette semaine',
		/** The period's credits: what's been spent of them, and when they come again. */
		month: 'Ce mois-ci',
		credits: 'Crédits restants',
		extra: (amount: string) => `+ ${amount} en plus`,
		used: (percent: number) => `${percent} % utilisé`,
		renews: (when: string) => `renouvelé le ${when}`,
		resets: (when: string) => `reprise : ${when}`,
		reached: (limit: string) => `${limit} : limite atteinte`
	},
	common: {
		add: 'Ajouter',
		cancel: 'Annuler',
		close: 'Fermer',
		continue: 'Continuer',
		copied: 'Copié',
		copy: 'Copier',
		create: 'Créer',
		default: 'Par défaut',
		delete: 'Supprimer',
		done: 'Terminé',
		edit: 'Modifier',
		more: 'Plus',
		newChat: 'Nouvelle discussion',
		remove: 'Retirer',
		rename: 'Renommer',
		save: 'Enregistrer',
		stop: 'Arrêter',
		tryAgain: 'Réessayer',
		checking: 'Vérification…',
		starting: 'Démarrage…',
		uploading: 'Envoi…',
		removeFile: (name: string) => `Retirer ${name}`,
		characters: (count: number, max: number) => `${count} / ${max} caractères`
	},

	errors: {
		requestFailed: (status: number) => `La requête a échoué (${status})`,
		uploadFailed: (status: number | null) =>
			`L’envoi a échoué (${status === null ? 'pas de connexion' : status})`,
		couldNotSave: 'Impossible d’enregistrer.',
		somethingWentWrong: 'Un problème est survenu.',
		thatDidntWork: 'Cela n’a pas fonctionné.',
		tooManyFiles: (max: number) => `${max} fichiers au maximum par message`,
		tooLarge: (mb: number) => `Plus de ${mb} Mo`,
		notSignedIn: 'Vous n’êtes pas connecté',
		adminsOnly: 'Réservé aux administrateurs',
		profileNotFound: 'Profil introuvable',
		conversationNotFound: 'Discussion introuvable',
		folderNotFound: 'Dossier introuvable',
		automationNotFound: 'Automatisation introuvable',
		messageEmpty: 'Le message est vide',
		noFile: 'Aucun fichier'
	},

	time: {
		justNow: 'à l’instant',
		seconds: (s: number) => `${s} s`,
		minutesSeconds: (m: number, s: number) => `${m} min ${s} s`,
		hoursMinutes: (h: number, m: number) => `${h} h ${m} min`,
		minutesAgo: (n: number) => `il y a ${n} min`,
		hoursAgo: (n: number) => `il y a ${n} h`
	},

	units: { bytes: 'o', kilobytes: 'Ko', megabytes: 'Mo' },

	archive: {
		title: 'Archives',
		description:
			'Dossiers et discussions d’avant la conversation unique. La recherche de la barre latérale les trouve aussi.',
		chats: 'Discussions',
		empty: 'Rien d’archivé pour l’instant.',
		chatCount: (n: number) => p(n, { one: `${n} discussion`, other: `${n} discussions` })
	},
	settings: {
		title: 'Paramètres',
		description: 'Votre nom et votre photo, et l’apparence de nolune sur cet appareil.',
		theme: 'Thème',
		system: 'Système',
		light: 'Clair',
		dark: 'Sombre',
		language: 'Langue',
		languageAuto: 'Celle du navigateur',
		languageHint:
			'Pour les menus et les boutons. nolune répond dans la langue dans laquelle vous écrivez.',
		technical: 'Afficher les détails techniques',
		technicalHint:
			'Afficher les commandes exactes que nolune exécute, la consommation de tokens et le cache du prompt.',
		expandSteps: 'Toujours afficher les étapes',
		expandStepsHint:
			'Déplier sous chaque réponse la liste de ce que nolune a fait, au lieu de la garder repliée.',
		sounds: 'Sons',
		soundsHint:
			'Des sons discrets quand nolune bouge tout seul, comme à l’accueil d’un nouveau profil.',
		logOut: 'Se déconnecter',
		deviceOnly: 'Ces paramètres ne sont enregistrés que sur cet appareil.',
		archive: 'Archives',
		archiveHint: 'Dossiers et anciennes discussions'
	},

	account: {
		name: 'Votre nom',
		hint: 'Tout le monde dans vos profils voit votre nom et votre photo, et nolune lit votre nom avec chaque message que vous envoyez.',
		addPicture: 'Ajouter une photo',
		changePicture: 'Changer de photo',
		removePicture: 'Retirer la photo',
		cropHint: 'Faites glisser la photo pour la placer dans le cercle.',
		zoom: 'Zoom',
		usePicture: 'Utiliser cette photo',
		cantOpen: 'Impossible d’ouvrir cette image. Essayez un JPEG ou un PNG.',
		nameRequired: 'Saisissez un nom.',
		nameTooLong: (max: number) => `Un nom peut compter au plus ${max} caractères.`,
		nameHasAt: 'Un nom ne peut pas contenir de @.',
		nameTaken: (name: string) => `Quelqu’un s’appelle déjà ${name}.`,
		emailInvalid: 'Saisissez une adresse e-mail, comme anna@example.com.',
		emailTaken: 'Quelqu’un se connecte déjà avec cette adresse.',
		passwordTooShort: (min: number) => `Un mot de passe doit faire au moins ${min} caractères.`,
		passwordTooSimple:
			'Utilisez 3 parmi : minuscules, majuscules, chiffres et symboles. Ou faites-le de 20 caractères ou plus.',
		passwordTooRepetitive: 'Ce mot de passe répète trop les mêmes caractères.',
		notPicture: 'nolune ne peut pas utiliser cette image.',
		pictureTooLarge: 'Cette image est trop grande.'
	},

	userMenu: {
		account: 'Compte',
		settings: 'Paramètres',
		allProfiles: 'Tous les profils',
		card: 'Votre fiche',
		modelsAndKeys: 'Modèles et clés',
		services: 'Services connectés',
		people: 'Personnes',
		logOut: 'Se déconnecter'
	},

	/** In nolune for iOS (ios/), which shows this web app in a window of its own. */
	app: {
		connectElsewhere: 'Se connecter à un autre nolune'
	},

	update: {
		available: (version: string) => `nolune ${version} est disponible`,
		running: (version: string) => `Vous avez la version ${version}.`,
		npm: 'Pour mettre à jour, lancez ceci dans un terminal sur l’ordinateur où nolune tourne :',
		source:
			'Pour mettre à jour, lancez ceci dans le dossier de nolune sur l’ordinateur où il tourne, puis redémarrez nolune :',
		app: 'Sur le Mac où nolune tourne, téléchargez la nouvelle app, quittez nolune depuis son icône dans la barre des menus, glissez la nouvelle dans Applications et ouvrez-la. L’icône de la barre des menus propose aussi le téléchargement.',
		kept: 'Les discussions, la mémoire et les paramètres restent tels quels. « Nouveautés » indique s’il y a autre chose à faire.',
		whatsNew: 'Nouveautés',
		download: 'Télécharger',
		copy: 'Copier la commande',
		check: 'Rechercher des mises à jour',
		checking: 'nolune demande sa dernière version à GitHub…',
		newest: (version: string) => `Vous avez la dernière version de nolune, ${version}.`,
		failed: 'Impossible de joindre GitHub. Réessayez dans un moment.',
		off: 'nolune ne cherche pas de nouvelles versions. Pour réactiver la recherche, lancez ceci sur l’ordinateur où nolune tourne :'
	},

	header: {
		openMenu: 'Ouvrir le menu'
	},

	sidebar: {
		label: 'Barre latérale',
		description: 'Discussions, dossiers et pages de ce profil.',
		profiles: 'Profils',
		newProfile: 'Nouveau profil',
		openSidebar: 'Ouvrir la barre latérale',
		closeSidebar: 'Fermer la barre latérale',
		searchChats: 'Rechercher des discussions',
		images: 'Images',
		automations: 'Automatisations',
		memory: 'Mémoire',
		skills: 'Compétences',
		people: 'Personnes et profil',
		folders: 'Dossiers',
		newFolder: 'Nouveau dossier',
		chats: 'Discussions',
		home: 'Accueil',
		history: 'Historique',
		noHistory: 'Les chats d’avant la conversation unique apparaissent ici.',
		working: ', en cours',
		showChats: (folder: string) => `Afficher les discussions de ${folder}`,
		hideChats: (folder: string) => `Masquer les discussions de ${folder}`,
		emptyFolder: 'Glissez des discussions ici, ou commencez-en une sur la page du dossier.',
		dropToTakeOut: 'Déposez ici pour sortir la discussion de son dossier.',
		noChats: 'Vos discussions apparaîtront ici.',
		searchDescription: 'Trouver une discussion par son titre',
		searchPlaceholder: 'Rechercher des discussions…',
		noResults: 'Aucune discussion trouvée.',
		deleteChatBody: 'Cela supprime {name} pour tout le monde dans {profile}.'
	},

	notifications: {
		title: 'Notifications',
		unseen: (n: number) =>
			`Notifications, ${p(n, { one: `${n} nouvelle`, other: `${n} nouvelles` })}`,
		clearAll: 'Tout effacer',
		new: 'Nouveau',
		showLess: 'Afficher moins',
		showAll: 'Tout afficher',
		dismiss: 'Ignorer',
		openChat: 'Ouvrir la discussion',
		continueInChat: 'Continuer dans une discussion',
		empty:
			'Rien pour l’instant. Demandez à nolune un rappel ou une vérification quotidienne, et ce qu’il trouve apparaîtra ici.',
		pushOn: 'Notifications sur cet appareil',
		pushTurnOn: 'Activer',
		pushTurnOff: 'Désactiver',
		pushBlocked: 'Les notifications de ce site sont bloquées dans les réglages du navigateur.',
		pushNeedsInstall:
			'Pour recevoir les notifications sur cet iPhone, ajoutez nolune à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil ») et ouvrez-le depuis là.',
		pushFailed: 'Impossible d’activer les notifications sur cet appareil.'
	},

	chat: {
		options: 'Options de la discussion',
		placeholder: 'Demandez à nolune',
		placeholderRunning: 'Ajoutez quelque chose pendant que nolune travaille…',
		disclaimer: 'nolune peut se tromper, et il peut modifier des fichiers sur cet ordinateur.',
		reconnecting: 'Reconnexion…',
		empty: 'Demandez quelque chose pour commencer.',
		readsAfterStep: 'nolune lira ceci après son étape en cours',
		typing: (names: string[]) =>
			`${list(names)} ${names.length === 1 ? 'est' : 'sont'} en train d’écrire`,
		working: 'nolune travaille',
		thinking: 'Réflexion',
		writing: 'Rédaction',
		cutOff: 'La réponse a été coupée parce qu’elle devenait trop longue.',
		refused: 'nolune a refusé de poursuivre cette demande.',
		automation: (title: string) => `Automatisation · ${title}`,
		fromNolune: (to: string) => `De nolune, pour ${to}`,
		finishedInBackground: (title: string) => `Terminé en arrière-plan · ${title}`,
		inBackground: 'Travail en arrière-plan',
		tools: {
			reload: 'Recharger les outils',
			reloadHint:
				'Donne à cette discussion les compétences et services connectés du profil tels qu’ils sont maintenant. Sa prochaine réponse relit toute la discussion, et coûte donc plus que d’habitude.',
			reloaded: 'Cette discussion a maintenant les dernières compétences et les derniers outils.',
			upToDate: 'Cette discussion avait déjà les dernières compétences et les derniers outils.',
			newSkills: (names: string) => `Nouvelles compétences : ${names}`,
			changedSkills: (names: string) => `Compétences mises à jour : ${names}`,
			removedSkills: (names: string) => `Compétences plus disponibles : ${names}`,
			newServices: (names: string) => `Connecté : ${names}`,
			changedServices: (names: string) => `Outils mis à jour : ${names}`,
			removedServices: (names: string) => `Déconnecté : ${names}`
		},
		aCommand: 'Une commande',
		subagent: (name: string) => `Sous-agent ${name}`,
		stopping: 'en cours d’arrêt',
		errorTitle: 'Un problème est survenu pendant que nolune répondait.',
		unanswered: 'nolune n’a pas encore répondu.',
		scrollToBottom: 'Aller au message le plus récent',
		subagentBanner:
			'Sous-agent {name} : nolune l’a lancé depuis {parent}, et il en rend compte là-bas.',
		subagentOnly: (name: string) => `Seul l’agent qui a lancé ${name} écrit ici.`,
		subagentRetry: 'Seul l’agent qui l’a lancé fait tourner un sous-agent.',
		hiddenBanner:
			'Une exécution en arrière-plan d’une automatisation. Envoyez un message pour la garder dans vos discussions.',
		aChat: 'une discussion',
		deleteTitle: 'Supprimer la discussion ?',
		deleteBody: 'Cela supprime {name} pour tout le monde dans le profil.',
		renameTitle: 'Renommer la discussion',
		chatName: 'Nom de la discussion',
		couldNotRename: 'Impossible de renommer la discussion.',
		switchTitle: (model: string) => `Passer à ${model} ?`,
		anotherModel: 'un autre modèle',
		effortTitle: (level: string) => `Passer la réflexion à « ${level} » ?`,
		switchCache: (model: boolean, missTokens: string | null) =>
			`nolune garde cette discussion en cache, pour que chaque réponse ne paie que ce qui est nouveau. ${model ? 'Un autre modèle' : 'Un autre niveau de réflexion'} ne peut pas s’en servir : la prochaine réponse relit toute la discussion, ce qui prend plus de temps et coûte plus cher${missTokens ? ` (un défaut du cache du prompt d’environ ${missTokens} tokens)` : ''}.`,
		switchFiles:
			'Certaines images et certains PDF de cette discussion ne passent pas à un autre fournisseur : le nouveau modèle reçoit l’emplacement de leurs fichiers et peut les regarder à nouveau.',
		switch: 'Changer',
		change: 'Modifier',
		compact: 'Résumer la discussion',
		compactTitle: 'Résumer la discussion ?',
		compactBody: (tokens: string | null) =>
			`Le modèle écrit un court résumé de la discussion jusqu’ici et continue à partir de celui-ci : chaque réponse lit moins${tokens ? ` (environ ${tokens} tokens actuellement)` : ''}. Tout le monde voit toujours la discussion en entier, mais le modèle peut oublier les détails absents du résumé.`,
		compactAction: 'Résumer',
		models: (models: string[]) => models.join(', puis '),
		usage: 'Consommation',
		tokensInOut: (input: string, output: string) =>
			`${input} tokens en entrée, ${output} en sortie`,
		cache: 'Cache',
		lastReply: 'Dernière réponse',
		wholeConversation: 'Toute la discussion',
		cacheSummary: (label: string, rate: string, read: string, written: string, uncached: string) =>
			`${label} : ${rate} en cache (${read} lus, ${written} écrits, ${uncached} hors cache)`,
		cacheMiss: (tokens: string) => `Défaut de cache · ${tokens} tokens traités à nouveau`,
		cacheExpired: (ttl: '5m' | '1h') =>
			`${ttl === '5m' ? 'Plus de 5 minutes se sont écoulées' : 'Plus d’une heure s’est écoulée'} depuis l’étape précédente : la discussion en cache a expiré et a été traitée à nouveau (plus lent et plus coûteux).`,
		cacheBroken:
			'Du contexte qui aurait dû venir du cache a été traité à nouveau (plus lent et plus coûteux). Cela arrive une fois quand on change de modèle ou de niveau de réflexion, qu’on déplace la discussion dans un autre dossier ou qu’on modifie son dossier.',
		cacheElsewhere:
			'Du contexte qui aurait dû venir du cache a été traité à nouveau (plus lent et plus coûteux). OpenAI garde le cache sur l’un de ses serveurs, et cette requête est sans doute arrivée sur un autre : nolune ne peut pas choisir lequel. Cela arrive aussi une fois quand on change de niveau de réflexion, qu’on déplace la discussion dans un autre dossier ou qu’on modifie son dossier.',
		contextChip: (used: string, window: string, rate: string) =>
			`${used} / ${window} · ${rate} en cache`,
		contextUsed: (used: string, window: string) =>
			`Contexte utilisé par la dernière réponse : ${used} sur ${window}`,
		contextMenu: (used: string, window: string) => `Contexte ${used} / ${window}`,
		cachedOverall: (rate: string) => `${rate} en cache au total`
	},

	steps: {
		thinking: 'Réflexion',
		thinkingDots: 'Réflexion…',
		summarizing: 'Résumé de la conversation jusqu’ici',
		summarized: 'A résumé la conversation jusqu’ici',
		summaryHint:
			'La conversation était devenue trop longue pour le modèle : il continue à partir de ce résumé.',
		summaryAsked:
			'Quelqu’un dans la discussion a demandé ce résumé : le modèle continue à partir de celui-ci.',
		summaryIdle:
			'La discussion est devenue calme, elle a donc été résumée : le modèle continue à partir de ce résumé.',
		running: (command: string) => `Exécution de ${command}`,
		runningACommand: 'Exécution d’une commande',
		ranACommand: 'A exécuté une commande',
		gettingReady: 'Préparation…',
		preparing: 'Préparation d’une commande…',
		stopped: 'Arrêté',
		thoughtFor: (duration: string) => `A réfléchi ${duration}`,
		thoughtForAMoment: 'A réfléchi un instant',
		workedFor: (duration: string) => `A travaillé ${duration}`,
		workedForAMoment: 'A travaillé un instant',
		ranCommands: (n: number) =>
			p(n, { one: `A exécuté ${n} commande`, other: `A exécuté ${n} commandes` }),
		failedCount: (n: number) => `${n} en échec`,
		blockedCount: (n: number) => p(n, { one: `${n} bloquée`, other: `${n} bloquées` }),
		failed: 'échec',
		didntWork: 'n’a pas fonctionné',
		statusStopped: 'arrêtée',
		statusNotRun: 'non exécutée',
		statusBlocked: 'bloquée',
		command: 'Commande',
		theCommand: 'La commande exécutée par nolune',
		inFolder: (cwd: string) => `dans ${cwd}`,
		noOutputYet: 'Pas encore de sortie…',
		noOutput: '(aucune sortie)'
	},

	composer: {
		placeholder: 'Demandez ce que vous voulez',
		message: 'Message',
		attach: 'Joindre des fichiers',
		send: 'Envoyer'
	},

	model: {
		model: 'Modèle',
		reasoning: 'Réflexion',
		efforts: {
			low: { label: 'Faible', hint: 'Les réponses les plus rapides' },
			medium: { label: 'Moyenne', hint: 'Convient à la plupart des choses' },
			high: { label: 'Élevée', hint: 'Réfléchit plus longtemps aux tâches difficiles' },
			xhigh: { label: 'Très élevée', hint: 'Prend son temps' },
			max: { label: 'Maximale', hint: 'La plus lente, pour les problèmes les plus durs' }
		}
	},

	commandMode: {
		title: 'Commandes dans cette discussion',
		auto: 'Automatique',
		autoHint: 'Un modèle vérifie chaque commande avant qu’elle ne s’exécute.',
		unrestricted: 'Sans restriction',
		unrestrictedHint: 'Les commandes s’exécutent sans vérification. Déconseillé.',
		adminsOnly: 'Seul un administrateur peut désactiver la vérification pour une discussion.',
		labelAuto: 'Commandes : mode automatique',
		labelUnrestricted: 'Commandes : sans restriction'
	},

	presence: {
		placeholder: 'Écrire à nolune',
		placeholderRunning: 'Ajoutez quelque chose pendant que nolune travaille…',
		send: 'Envoyer',
		sendFailed: 'Envoi impossible. Réessayez.',
		thinking: 'Réflexion…',
		conversation: 'Toute la conversation',
		tasksRunning: (n: number) =>
			p(n, { one: `${n} tâche en cours`, other: `${n} tâches en cours` }),
		moreTasks: (n: number) => `+${n} autres`,
		showMore: 'Voir plus',
		showLess: 'Voir moins',
		gotIt: 'Compris',
		open: 'Ouvrir',
		reply: 'Répondre',
		kinds: {
			question: 'Une question',
			failure: 'Un problème',
			result: 'Terminé',
			update: 'Nouvelle'
		},
		task: {
			statuses: {
				pending: 'Démarre',
				running: 'En cours',
				stopping: 'Arrêt en cours',
				done: 'Terminée',
				failed: 'Échouée',
				stopped: 'Arrêtée'
			},
			started: (ago: string) => `démarrée ${ago}`,
			from: (chat: string) => `depuis ${chat}`,
			noSteps: 'Pas encore d’étapes.',
			result: 'Résultat',
			steer: 'Dire quelque chose à cette tâche',
			steerPlaceholder: 'Dites quelque chose à cette tâche, comme « énergie verte uniquement »',
			steered: 'Envoyé. Elle le lira à sa prochaine étape.',
			stop: 'Arrêter',
			details: 'Voir le détail',
			/** A task that asked people something (`nolune agent ask`) and waits for the answer. */
			waiting: 'Attend ta réponse',
			asks: 'Sa question',
			answerPlaceholder: 'Réponds ici',
			answered: 'Envoyé. Elle continue avec ta réponse.'
		},
		history: 'Ce chat date d’avant. Lisez-le ici, et parlez à nolune depuis l’accueil.',
		goHome: 'Accueil'
	},
	newChat: {
		greetings: {
			morning: [
				(name: string) => `Bonjour${to(name)} !`,
				(name: string) => `Bonjour${to(name)}. Par quoi commence-t-on aujourd’hui ?`,
				(name: string) => `Un café d’abord, ou on s’y met tout de suite${to(name)} ?`,
				(name: string) => `Qu’est-ce qu’on fait aujourd’hui${to(name)} ?`
			],
			afternoon: [
				(name: string) => `Bon après-midi${to(name)} !`,
				(name: string) => `Bonjour${to(name)}. Comment se passe la journée ?`,
				(name: string) => `Je vous décharge de quelque chose cet après-midi${to(name)} ?`,
				(name: string) => `Besoin d’un coup de main cet après-midi${to(name)} ?`
			],
			evening: [
				(name: string) => `Bonsoir${to(name)} !`,
				(name: string) => `Bonsoir${to(name)}. Comment s’est passée votre journée ?`,
				(name: string) => `Il reste quelque chose à faire aujourd’hui${to(name)} ?`,
				(name: string) => `Qu’est-ce qu’on prévoit pour ce soir${to(name)} ?`
			],
			night: [
				(name: string) => `Encore debout${to(name)} ?`,
				(name: string) => `Pas sommeil${to(name)} ? Je suis là.`,
				(name: string) => `Une longue nuit${to(name)} ?`,
				(name: string) => `Il se fait tard${to(name)}. De quoi avez-vous besoin ?`
			],
			anytime: [
				(name: string) => `Comment puis-je vous aider${to(name)} ?`,
				(name: string) => `À quoi pensez-vous${to(name)} ?`,
				(name: string) => `Sur quoi travaille-t-on${to(name)} ?`,
				(name: string) => `Quel plaisir de vous voir${to(name)} ! Quoi de neuf ?`
			]
		},
		noModels:
			'Aucun modèle n’est encore configuré. Un administrateur peut en ajouter un sur la page « Modèles et clés » ou avec {command}.',
		couldNotStart: 'Impossible de commencer la discussion.',
		suggestions: {
			reminder: { label: 'Créer un rappel', text: 'Rappelle-moi demain à 9 h de ' },
			weather: {
				label: 'Météo du jour',
				text: 'Chaque jour de semaine à 7 h 30, regarde la météo et dis-nous s’il faut prendre un parapluie.'
			},
			file: { label: 'Trouver un fichier', text: 'Trouve sur cet ordinateur le fichier nommé ' },
			space: {
				label: 'Espace disponible',
				text: 'Combien d’espace disque reste-t-il sur cet ordinateur ?'
			}
		},
		pickModel: 'Choisissez un modèle.',
		pickEffort: 'Choisissez un niveau de réflexion.',
		folderGone: 'Ce dossier a été supprimé. Choisissez-en un autre.'
	},

	folders: {
		inFolder: (name: string) => `Dans le dossier ${name}`,
		startInFolder: 'Commencer dans un dossier',
		startOutside: 'Commencer hors du dossier',
		noFolder: 'Aucun dossier',
		newFolderDots: 'Nouveau dossier…',
		moveTo: 'Déplacer vers un dossier',
		moveTechnical:
			'Le déplacement reconstruit le prompt système : la prochaine réponse relit donc une fois toute la discussion (un défaut du cache du prompt).',
		move: 'Après un déplacement, la prochaine réponse prend un peu plus de temps.',
		newTitle: 'Nouveau dossier',
		newDescription:
			'Regroupez les discussions liées. Chaque discussion d’un dossier reçoit ses instructions et ses fichiers.',
		namePlaceholder: 'Voyage au Japon',
		name: 'Nom du dossier',
		create: 'Créer le dossier',
		renameTitle: 'Renommer le dossier',
		couldNotRename: 'Impossible de renommer le dossier.',
		deleteTitle: 'Supprimer le dossier ?',
		deleteBody:
			'{name} est supprimé pour tout le monde dans le profil. Ses discussions reviennent dans votre liste, sans ses instructions ni ses fichiers. Les fichiers sont déplacés dans ~/.nolune/trash.',
		options: 'Options du dossier',
		newChatIn: (name: string) => `Nouvelle discussion dans ${name}`,
		instructions: 'Instructions',
		instructionsHint: 'Ce que nolune doit savoir ou faire dans chaque discussion ici.',
		instructionsPlaceholder:
			'Nous préparons deux semaines au Japon en avril avec les enfants (7 et 10 ans). Des programmes tranquilles et un budget sous 600 000 ¥.',
		changesTechnical:
			'Les discussions du dossier reçoivent les changements à leur prochain message, qui relit une fois la discussion (un défaut du cache du prompt).',
		changes: 'Les discussions du dossier reçoivent les changements à leur prochain message.',
		files: 'Fichiers',
		addFiles: 'Ajouter des fichiers',
		filesHint:
			'Photos, documents, tout ce que vous voulez. nolune sait où ils sont enregistrés et les ouvre quand ils comptent.',
		noFiles: 'Aucun fichier pour l’instant',
		savedIn: (dir: string) => `Enregistrés dans ${dir}`,
		couldNotAdd: 'Impossible d’ajouter les fichiers.',
		couldNotAddOffline: 'Impossible d’ajouter les fichiers. Vérifiez la connexion et réessayez.',
		chats: 'Discussions',
		noChats:
			'Les discussions commencées ici apparaissent ici. Vous pouvez aussi glisser des discussions sur le dossier dans la barre latérale.'
	},

	attachments: {
		open: (name: string) => `Ouvrir ${name}`,
		download: 'Télécharger',
		previous: 'Image précédente',
		next: 'Image suivante',
		position: (n: number, total: number) => `${n} sur ${total}`,
		onlyPath: (note: string) => `nolune n’a reçu que l’emplacement du fichier : ${note}`
	},

	markdown: {
		text: 'texte',
		picture: 'Image',
		notAvailable: 'Indisponible'
	},

	images: {
		title: 'Images',
		shapes: { square: 'Carré', portrait: 'Portrait', landscape: 'Paysage', auto: 'Auto' },
		shape: 'Format',
		groups: 'Groupes de modèles',
		noTemplates: 'Aucun modèle pour l’instant.',
		cantMakeYet: 'nolune ne peut pas encore créer d’images.',
		needsKeyAdmin: 'Il faut une clé d’API {provider}. {link}.',
		addKeyLink: 'Ajoutez-la dans « Modèles et clés »',
		needsKey: (provider: string) =>
			`Il faut une clé d’API ${provider}. Demandez à un administrateur de l’ajouter.`,
		adminSetsUp: 'Un administrateur le configure sur l’ordinateur où tourne nolune.',
		describe: 'Décrivez une image',
		describeHint:
			'nolune crée l’image dans une nouvelle discussion, où vous pouvez demander des changements.',
		onlyPictures: 'Seules des images peuvent être utilisées ici.',
		atMostPictures: (n: number) => `${n} images au maximum.`,
		changePicture: (label: string | null) => (label ? `Changer : ${label}` : 'Changer l’image'),
		addPicture: 'Ajouter une image',
		draw: 'Dessiner',
		choosePhotoOfDrawing: 'Choisir une photo d’un dessin',
		usePhotoOfDrawing: 'Utiliser une photo d’un dessin',
		startDrawing: 'Commencer à dessiner',
		takePhoto: 'Prendre une photo',
		choosePhoto: 'Choisir une photo',
		tryIt: 'Essayer',
		yourOwn: (label: string) => `votre choix : ${label.toLowerCase()}`,
		pickFromList: (label: string) => `Choisir dans la liste : ${label.toLowerCase()}`,
		custom: 'Personnalisé…',
		addAnything: 'Ajoutez autre chose…',
		uploadingPicture: 'Envoi de l’image…',
		addDrawingFirst: 'Ajoutez d’abord un dessin.',
		addPhotoFirst: 'Ajoutez d’abord une photo.',
		generate: 'Générer',
		noModel: 'Aucun modèle de discussion n’est encore configuré.',
		notPicture: (name: string) => `${name} n’est pas une image.`,
		templateGone: 'Ce modèle n’existe plus.',
		describeFirst: 'Décrivez d’abord l’image.'
	},

	drawing: {
		title: 'Dessin',
		tool: 'Outil',
		pen: 'Crayon',
		eraser: 'Gomme',
		undo: 'Annuler',
		penSize: 'Épaisseur du crayon',
		color: (color: string) => `Couleur ${color}`,
		use: 'Utiliser ce dessin'
	},

	emoji: {
		value: (label: string, value: string) => `${label} : ${value || 'aucun'}`,
		pickUpTo: (n: number) => `Choisissez-en jusqu’à ${n}`,
		removeLast: 'Retirer le dernier emoji'
	},

	memory: {
		title: 'Mémoire',
		intro: (profile: string) =>
			`Ce dont nolune se souvient pour ${profile}, partagé par tous ses membres. Chaque discussion commence avec la note épinglée L’essentiel ; nolune lit les autres quand une discussion en a besoin et enregistre ce qu’il apprend en chemin. Pour ajouter quelque chose, dites-le-lui simplement dans une discussion, par exemple « Retiens qu’Anna est allergique aux fruits à coque ».`,
		total: (count: number, topics: number) =>
			`${count === 1 ? 'souvenir' : 'souvenirs'} dans ${p(topics, { one: `${topics} sujet`, other: `${topics} sujets` })}`,
		newThisWeek: (n: number) =>
			p(n, { one: `${n} nouveau cette semaine`, other: `${n} nouveaux cette semaine` }),
		updated: (ago: string) => `mis à jour ${ago}`,
		memories,
		pinned: 'épinglée, dans chaque nouvelle discussion',
		edit: (topic: string) => `Modifier ${topic}`,
		forget: (topic: string) => `Oublier ${topic}`,
		note: (topic: string) => `Note ${topic}`,
		corePlaceholder:
			'Par exemple :\n- Anna et Ben sont les parents, Mia a 7 ans\n- À la maison, on parle russe\n- Mia est allergique aux fruits à coque',
		coreEmpty:
			'Rien pour l’instant. Écrivez ici ce que nolune doit garder en tête dans chaque discussion : qui est qui dans la famille, les langues que vous parlez, les allergies. nolune la complète aussi.',
		forgetTitle: (topic: string) => `Oublier « ${topic} » ?`,
		forgetBody:
			'nolune oublie tout ce qu’il y a dans {path} pour tout le monde dans {profile}. Les discussions qui l’ont déjà lu gardent ce qu’elles ont lu.',
		forgetButton: 'Oublier',
		empty: 'La note est vide. Pour la supprimer, utilisez Oublier.',
		conflict: (problem: string) =>
			`${problem} Enregistrez à nouveau pour garder votre version, ou annulez pour voir celle de nolune.`,
		saved: 'Enregistré. Les nouvelles discussions verront le changement.',
		forgot: (path: string) => `nolune a oublié tout ce qu’il y avait dans ${path}.`,
		learn: 'Apprendre des discussions',
		learnHint:
			'Quand une discussion est calme depuis quelques minutes, nolune la relit et garde ce qui mérite d’être retenu. C’est chaque fois une courte requête de plus au modèle de la discussion. Désactivé, nolune ne garde que ce à quoi il pense pendant la discussion.',
		learned: (ago: string) => `appris ${ago}`,
		learnedAWhileAgo: 'appris il y a un moment',
		topicLabel: (topic: string, n: number) => `${topic} : ${memories(n)}. Afficher la note.`,
		nothingInIt: 'Encore vide',
		showFewer: 'Afficher moins',
		showAllTopics: (n: number) => `Afficher les ${n} sujets`,
		older: 'Plus ancien',
		newer: 'Plus récent',
		nothingYet:
			'Rien de mémorisé pour l’instant. Chaque chose que nolune apprend devient ici un point.',
		categories: {
			core: 'L’essentiel',
			people: 'Personnes',
			home: 'Maison',
			health: 'Santé',
			plans: 'Agenda',
			routines: 'Habitudes',
			pets: 'Animaux',
			places: 'Lieux',
			projects: 'Projets',
			other: 'Autre',
			unsorted: 'Sans catégorie'
		},
		unsortedHint:
			'D’avant que la mémoire ait des catégories : nolune la lit, mais n’y ajoute rien. Déplacez-la dans une catégorie pour qu’elle continue de s’enrichir.',
		memberNote: (name: string) => `membre : ${name}`,
		/** Members' cards: a note each that goes with them into all their profiles. */
		cards: {
			group: 'Fiches',
			title: (name: string) => `Fiche de ${name}`,
			yours: 'Votre fiche',
			intro:
				'La fiche de chaque membre dit ce qu’il a raconté de lui-même à nolune et raconterait à n’importe qui. Elle le suit dans tous ses profils, et chaque discussion commence avec elle. Lui seul la modifie.',
			everywhere: 'suit son propriétaire dans tous ses profils',
			yoursEverywhere: 'vous suit dans tous vos profils',
			readBy: (profiles: string[]) => `Tout le monde dans ${list(profiles)} peut la lire.`,
			empty: (name: string) => `La fiche de ${name} est vide pour l’instant.`,
			yoursEmpty:
				'Votre fiche est vide pour l’instant. Parlez de vous à nolune dans n’importe quelle discussion, par exemple « Je suis végétarien », et cela ira sur votre fiche, pour tous vos profils.',
			edit: 'Modifier votre fiche',
			make: 'Créez votre fiche',
			makeHint: (n: number) =>
				`Vos notes dans vos profils disent déjà ${p(n, { one: `${n} chose`, other: `${n} choses` })} sur vous. Choisissez ce qui doit vous suivre partout.`
		},
		move: {
			button: (topic: string) => `Déplacer ${topic}`,
			title: (topic: string) => `Déplacer « ${topic} »`,
			body: 'Choisissez où elle va. Si cette note existe déjà, les deux n’en font plus qu’une.',
			to: 'Déplacer vers',
			choose: 'Choisir où',
			categories: 'Catégories',
			newPerson: 'Quelqu’un de nouveau…',
			newProject: 'Un nouveau projet…',
			personName: 'Son nom',
			projectName: 'Nom du projet',
			moveHint: (target: string) => `Elle devient ${target}.`,
			mergeHint: (from: string, into: string) =>
				`Ce que dit « ${from} » est ajouté à « ${into} », sans répétitions, et « ${from} » disparaît. Utile pour deux notes sur la même personne.`,
			move: 'Déplacer',
			merge: 'Fusionner',
			moved: (from: string, to: string) => `${from} déplacée vers ${to}.`,
			merged: (from: string, into: string) => `${from} fusionnée avec ${into}.`
		},
		/** What nolune saved from a chat by itself: in that chat, and at the top of this page. */
		changes: {
			saved: (n: number) => `${memories(n)} enregistré${n === 1 ? '' : 's'}`,
			added: 'Nouveau',
			changed: 'Modifié',
			before: (text: string) => `avant : ${text}`,
			openNote: (topic: string) => `Ouvrir ${topic} dans Mémoire`,
			undo: 'Annuler',
			undone: 'Annulé',
			undoneBy: (name: string) => `Annulé par ${name}`,
			changedSince:
				'Cela a changé depuis, donc impossible d’annuler ici. Modifiez la note sur la page Mémoire.',
			alreadyUndone: 'C’est déjà annulé.',
			keepHere: 'Garder seulement ici',
			keepHereHint: (profile: string) =>
				`Le retirer de votre fiche et le garder seulement dans votre note de ${profile}`,
			ownerOnly: (name: string) => `Ceci ne peut être annulé que par ${name}.`,
			recent: 'Enregistré depuis les discussions',
			recentHint:
				'Ce que nolune a noté de lui-même quand les discussions se sont calmées, ces deux dernières semaines.',
			fromChat: 'de {chat}',
			deletedChat: 'd’une discussion supprimée',
			showAll: (n: number) => `Tout afficher (${n})`,
			untitled: 'une discussion'
		}
	},

	/** The person's own card, on a page of its own. */
	card: {
		title: 'Votre fiche',
		intro:
			'Ce que nolune sait de vous, où que vous soyez : les langues que vous parlez, ce que vous mangez, comment vous aimez les réponses. Elle vous suit dans tous vos profils, et chaque nouvelle discussion y commence avec elle. Seul ce que vous dites de vous-même y va, et c’est vous qui la modifiez ici.',
		readBy: (profiles: string[]) => `Tout le monde dans ${list(profiles)} peut la lire.`,
		inNoProfile: 'Vous n’êtes encore dans aucun profil, donc personne ne la lit.',
		empty:
			'Rien pour l’instant. Parlez de vous à nolune dans une discussion, ou reprenez ci-dessous ce que disent déjà vos notes dans vos profils.',
		placeholder:
			'Par exemple :\n- Parle français et anglais\n- Végétarienne\n- Préfère les réponses courtes, en unités métriques',
		edit: 'Modifier',
		emptyText: 'Votre fiche est vide. Pour la vider, utilisez Vider.',
		saved: 'Enregistré. Les nouvelles discussions de tous vos profils le verront.',
		clear: 'Vider',
		clearTitle: 'Vider votre fiche ?',
		clearBody:
			'nolune oublie ce que dit votre fiche, dans tous vos profils. Les discussions déjà commencées gardent ce qu’elles ont lu.',
		cleared: 'Votre fiche est vide maintenant.',
		bring: {
			title: 'Reprendre de vos notes',
			intro:
				'Ce que vos notes dans vos profils disent de vous. Est coché ce que plusieurs d’entre elles disent, ainsi que vos règles épinglées dans un profil. Ce que vous ajoutez passe sur votre fiche et quitte les notes d’où il vient, qui lisent maintenant votre fiche. Qui vous êtes pour les gens d’un profil et comment ils vous y appellent restent là.',
			rule: 'votre règle',
			add: (n: number) => `Ajouter ${n} à votre fiche`,
			added: (n: number, left: number) =>
				n || left
					? `${p(n, { one: `${n} chose ajoutée`, other: `${n} choses ajoutées` })} à votre fiche.${left ? ` ${left} n’y ${left === 1 ? 'tenait' : 'tenaient'} plus : elle garde quelques choses, pas tout.` : ''}`
					: 'Rien n’a été ajouté.'
		},
		changes: {
			title: 'Ce que nolune a changé',
			intro:
				'Ce que nolune a mis sur votre fiche dans les discussions de vos profils. Personne d’autre que vous ne voit d’où vient chaque chose.',
			inProfile: 'dans {profile}',
			fromChat: 'dans {profile}, depuis {chat}'
		}
	},

	automations: {
		title: 'Automatisations',
		intro:
			'Ce que nolune fait de lui-même : rappels, vérifications régulières et réponses à d’autres applis. Ce qu’il trouve apparaît sous la cloche. Pour en ajouter ou en modifier une, demandez-le simplement à nolune dans une discussion.',
		today: 'Aujourd’hui',
		previousMonth: 'Mois précédent',
		nextMonth: 'Mois suivant',
		dayLabel: (day: string, runs: number) =>
			`${day} : ${runs ? p(runs, { one: `${runs} exécution`, other: `${runs} exécutions` }) : 'rien'}`,
		nothingRan: 'Rien ne s’est exécuté ce jour-là.',
		nothingRuns: 'Rien n’est prévu ce jour-là.',
		timeZone: (zone: string) => `Les heures sont dans le fuseau horaire de l’ordinateur (${zone}).`,
		all: 'Toutes les automatisations',
		next: (when: string) => `prochaine ${when}`,
		states: { paused: 'en pause', done: 'terminée' },
		runNow: 'Exécuter maintenant',
		pause: 'Mettre en pause',
		resume: 'Reprendre',
		description: 'Description',
		descriptionPlaceholder: 'Ce qu’elle fait, en une phrase',
		instructions: 'Instructions pour nolune',
		instructionsTechnical: (model: string, effort: string) =>
			`Instructions pour nolune (${model}, réflexion ${effort})`,
		script: 'Script : tourne sans le modèle et appelle {command} quand nolune est nécessaire',
		webhook:
			'URL du webhook. Gardez-la secrète : toute personne qui l’a peut lancer une exécution. Envoyez-lui du JSON en POST.',
		confirmDelete: (name: string) => `Supprimer « ${name} » ?`,
		recentRuns: (n: number) => `Exécutions récentes (${n})`,
		noRuns: 'Aucune exécution pour l’instant',
		statuses: {
			pending: 'en attente',
			running: 'en cours',
			ok: 'terminé',
			notified: 'notifié',
			silent: 'rien à signaler',
			stopped: 'arrêté',
			failed: 'échec'
		},
		sources: {
			cron: 'planifiée',
			once: 'planifiée',
			webhook: 'webhook',
			wake: 'réveillée par un script',
			manual: 'lancée à la main'
		},
		scriptRun: (status: string) => `script : ${status}`,
		view: 'voir',
		output: 'sortie',
		empty:
			'Aucune automatisation pour l’instant. Demandez à nolune dans une discussion, par exemple :',
		examples: [
			'« Chaque jour de semaine à 7 h 30, regarde la météo et dis-nous s’il faut prendre un parapluie. »',
			'« Rappelle à Anna demain à 17 h d’aller chercher le colis. »',
			'« Vérifie mes e-mails toutes les 10 minutes et préviens-moi quand l’école écrit. »'
		],
		defaultModel: 'le modèle par défaut',
		saved: (name: string) => `« ${name} » enregistrée.`,
		started: (name: string) => `« ${name} » lancée. Sa réponse apparaîtra sous la cloche.`,
		startedScript: (name: string) => `Le script de « ${name} » a été lancé.`,
		paused: (name: string) => `« ${name} » est en pause.`,
		resumed: (name: string) => `« ${name} » est de nouveau active.`,
		deleted: (name: string) => `« ${name} » supprimée.`,
		describe,
		scheduleAfterName: lowerFirst,
		customSchedule: 'Selon un calendrier personnalisé',
		once: 'Une fois',
		onceAt: (when: string) => `Une fois, ${when}`,
		onWebhook: 'Quand une autre appli appelle son lien',
		dayAt: (day: string, time: string) => `${day} à ${time}`
	},

	skills: {
		title: 'Compétences',
		intro:
			'Les compétences sont des instructions que nolune suit pour des tâches précises. Il voit le nom et la description de chaque compétence activée, et lit le reste quand une tâche le demande. Désactiver celles dont ce profil n’a pas besoin aide nolune à rester concentré. Les changements s’appliquent aux nouvelles discussions, et à une discussion en cours quand quelqu’un recharge ses outils.',
		summary: (on: number, total: number, tokens: string) =>
			`${on} sur ${total} activées · environ ${tokens} tokens au début de chaque nouvelle discussion`,
		madeFor: (profile: string) => `Faites pour ${profile}`,
		shared: 'Partagées par tous les profils',
		builtIn: 'Intégrées à nolune',
		allOff: 'Tout désactiver',
		allOn: 'Tout activer',
		tokens: (n: string) => `~${n} tokens`,
		use: (name: string) => `Utiliser ${name}`,
		empty:
			'Aucune compétence pour l’instant. Quand nolune trouve comment faire quelque chose, il peut l’enregistrer comme compétence pour la prochaine fois.',
		gone: 'Cette compétence n’existe plus.'
	},

	profile: {
		title: 'Personnes et profil',
		name: 'Nom',
		profileName: 'Nom du profil',
		folder: (slug: string) => `Dossier : ~/.nolune/profiles/${slug} (ne change pas)`,
		avatar: 'Avatar',
		avatarHint:
			'L’apparence de nolune dans les discussions de ce profil. Tout le monde ici voit le même, et nolune peut le changer si on le lui demande.',
		soul: 'Âme',
		soulHint: (profile: string) =>
			`Qui est nolune pour ${profile} : son caractère, ce qui compte pour lui, sa façon de parler. Chaque discussion commence avec elle, et nolune la modifie aussi quand vous lui demandez d’être différent.`,
		soulPlaceholder:
			'Tu es chaleureux et un peu espiègle, et tu réponds brièvement. Avec les enfants, tu expliques simplement, sans jamais les prendre de haut. Quand tu ne sais pas, tu le dis.',
		changesTechnical:
			'Les discussions reçoivent les changements à leur prochain message, qui relit une fois la discussion (un défaut du cache du prompt).',
		changes: 'Les discussions reçoivent les changements à leur prochain message.',
		members: 'Membres',
		membersHint:
			'Tout le monde ici voit les mêmes discussions, y écrit, et peut demander n’importe quoi à nolune.',
		personToAdd: 'Personne à ajouter',
		chooseSomeone: 'Choisissez quelqu’un à ajouter',
		everyoneIsMember: 'Tout le monde est déjà membre.',
		deleteTitle: 'Supprimer le profil',
		deleteHint:
			'Supprime toutes ses discussions pour tout le monde. Le dossier est déplacé dans ~/.nolune/trash.',
		deleteButton: 'Supprimer ce profil',
		deleteConfirm: (name: string) => `Supprimer « ${name} » ?`,
		deleteBody:
			'Toutes ses discussions sont supprimées pour tout le monde. Le dossier est déplacé dans ~/.nolune/trash.',
		renamed: 'Renommé.',
		soulSaved: 'Âme enregistrée.',
		soulRemoved: 'Âme supprimée.',
		added: (name: string) => `${name} a été ajouté.`,
		removed: 'Retiré.',
		memberNote: (note: string) => `Note : ${note}`,
		noteStarts: (note: string) => `Note : ${note}, créée dès qu’il y a quelque chose à noter`,
		mayHaveNote: 'nolune a peut-être déjà une note sur cette personne',
		chooseNote: 'Choisir la note',
		changeNote: 'Changer de note',
		linked: (name: string, note: string) => `La note de ${name} est maintenant ${note}.`,
		chooser: {
			addTitle: (name: string) => `nolune connaît-il déjà ${name} ?`,
			linkTitle: (name: string) => `Quelle note parle de ${name} ?`,
			body: (name: string) =>
				`La mémoire a des notes qui pourraient parler de ${name}. Choisissez la sienne : nolune saura que ce qu’elle dit concerne cette personne et y ajoutera ce qu’elle raconte d’elle-même.`,
			linkBody: (name: string) =>
				`Choisissez la note sur ${name} : nolune y ajoutera ce que cette personne raconte d’elle-même.`,
			current: 'actuelle',
			alsoCalled: (names: string) => `Autres noms : ${names}`,
			more: (n: number) => `et ${n} de plus`,
			newNote: 'Quelqu’un d’autre : commencer une nouvelle note',
			privacy: (name: string) =>
				`${name} pourra lire toute la mémoire de ce profil, y compris cette note. Vérifiez qu’elle ne contient rien à garder secret pour cette personne, comme une surprise.`,
			add: (name: string) => `Ajouter ${name}`,
			link: 'Associer'
		}
	},

	avatars: {
		probe: 'Sonde',
		campfire: 'Feu de camp',
		lantern: 'Lanterne',
		planet: 'Planète',
		quantum: 'Quantique',
		comet: 'Comète',
		moon: 'Lune',
		satellite: 'Satellite'
	},

	profiles: {
		title: 'Profils',
		intro:
			'Un profil est un espace avec ses propres discussions, sa mémoire et son assistant. Vous pouvez être dans plusieurs et passer de l’un à l’autre en haut de la barre latérale.',
		hello: (name: string) => `Bonjour${to(name)} !`,
		start: 'Commençons par un profil rien qu’à vous.',
		justYou: 'Rien que vous',
		own: {
			title: 'Votre propre profil',
			about:
				'Pour vos projets, vos idées et vos plans. Personne d’autre n’y est, sauf si vous ajoutez quelqu’un.',
			create: 'Créer mon profil'
		},
		shared: {
			title: 'Profils partagés',
			about:
				'Pour les personnes avec qui vous faites des choses. Tout le monde y voit les mêmes discussions et la même mémoire, et nolune sait qui écrit.',
			examples: {
				family: { name: 'Famille', about: 'Menus, la maison, les habitudes de la famille' },
				friends: { name: 'Amis', about: 'Voyages, soirées jeux, qui doit quoi à qui' },
				couple: {
					name: 'Nous deux',
					about: 'Pour un couple : sorties, voyages, projets pour la maison'
				}
			},
			addPeople: 'Une fois créé, ajoutez des personnes dans {settings}.',
			needsAccount: 'Il leur faut d’abord un compte ici, que vous créez dans {people}.',
			askForAccount:
				'Il leur faut d’abord un compte ici : demandez à la personne qui a installé nolune.',
			custom: 'Ou choisissez vous-même un nom'
		},
		staysHere:
			'Ce qui est dit dans un profil y reste. Seule {card} vous suit dans chacun : ce que vous diriez de vous à n’importe qui, comme les langues que vous parlez.',
		yourCard: 'votre fiche',
		namePlaceholder: 'p. ex. Mamie, Devoirs, Notre voyage',
		name: 'Nom du profil',
		needsName: 'Donnez un nom au profil.'
	},

	/** L’accueil d’un nouveau profil. Ici nolune parle en son nom : « je », c’est l’assistant. */
	welcome: {
		title: 'Faisons de cet endroit le vôtre.',
		subtitle: 'Quelques questions rapides, et vous vous sentirez chez vous.',
		go: 'C’est parti',
		takesAMinute: 'Environ une minute',
		skipIntro: 'Passer l’intro',
		skipHint: 'Cliquez n’importe où pour passer',
		back: 'Retour',
		soundsOn: 'Activer les sons',
		soundsOff: 'Couper les sons',
		progress: (n: number, total: number) => `Étape ${n} sur ${total}`,
		model: {
			title: 'Avec quoi dois-je réfléchir ?',
			subtitle:
				'Choisissez ce qui me fait tourner. Vous pourrez en ajouter d’autres dans Modèles et clés.',
			askAdmin:
				'Il me faut un modèle pour discuter. Demandez à la personne qui a installé nolune d’en ajouter un dans Modèles et clés ; tout le reste fonctionne déjà.',
			choices: {
				'nolune-plan': {
					title: 'Abonnement nolune',
					about: 'Discussions, images et recherche dans la mémoire en un abonnement, sans clé'
				},
				'claude-plan': {
					title: 'Abonnement Claude',
					about: 'Un abonnement Pro ou Max, via Claude Code sur cet ordinateur'
				},
				'chatgpt-plan': {
					title: 'Abonnement ChatGPT',
					about: 'Un abonnement Plus ou Pro, connecté avec ChatGPT'
				},
				anthropic: { title: 'Clé d’API Anthropic', about: 'Modèles Claude, payés à l’usage' },
				openai: { title: 'Clé d’API OpenAI', about: 'Modèles GPT, payés à l’usage' },
				openrouter: {
					title: 'Clé d’API OpenRouter',
					about: 'Claude, GPT, Gemini et d’autres avec une seule clé'
				},
				xai: { title: 'Clé d’API xAI', about: 'Modèles Grok, payés à l’usage' }
			},
			/** With the nolune plan offered, the rest of the choices are one step further. */
			others: {
				title: 'Autres fournisseurs',
				about: 'Un abonnement Claude ou ChatGPT que vous avez déjà, ou votre propre clé d’API'
			},
			checkingPlan: 'Vérification de la connexion…',
			pasteKey: (label: string) => `Collez votre clé ${label}`,
			checkKey: 'Vérifier la clé',
			keyWorks: 'La clé fonctionne.',
			finishOnAdmin: 'Connectez-vous dans {link}, puis vérifiez à nouveau.',
			checkAgain: 'Vérifier à nouveau',
			pickModel: 'Avec quel modèle les nouvelles discussions doivent-elles commencer ?',
			asking: 'Récupération des modèles…',
			modelId: 'Identifiant du modèle',
			/** Signing in with ChatGPT right in the step. */
			chatgpt: {
				title: 'Se connecter avec ChatGPT',
				about:
					'Connectez-vous sur la page de ChatGPT et autorisez nolune à utiliser votre abonnement Plus ou Pro. Les discussions compteront alors dans l’utilisation de l’abonnement, comme dans ChatGPT.',
				newTab: 'La page de connexion de ChatGPT s’ouvre dans un nouvel onglet.',
				waiting: 'Une fois connecté là-bas, cette page continue toute seule.',
				starting: 'Préparation de la page de connexion de ChatGPT…',
				tryAgain: 'Réessayer',
				otherDevice: 'Vous vous connectez sur un autre appareil ?'
			},
			nolune: {
				title: 'Associez nolune à votre abonnement',
				about:
					'Ouvrez la page d’association sur n’importe quel appareil, connectez-vous à votre compte nolune et vérifiez le code. Les discussions passent alors par votre abonnement, sans clé.',
				open: 'Ouvrir la page d’association',
				code: 'Votre code',
				waiting: 'Dès que c’est associé là-bas, cette page continue d’elle-même.',
				starting: 'Obtention d’un code…',
				tryAgain: 'Réessayer',
				noPlanTitle: 'Prenez votre abonnement nolune',
				noPlan:
					'Le compte auquel nolune est associé n’a pas encore d’abonnement. Abonnez-vous sur le site de nolune, puis revenez : cette page continue d’elle-même dès que l’abonnement a commencé.',
				subscribe: 'S’abonner'
			}
		},
		avatar: {
			title: 'Qui dois-je être ?',
			subtitle: (profile: string) => `Choisissez un visage pour ${profile}.`,
			thisOne: 'Celui-ci',
			hello: 'Faisons connaissance.'
		},
		memory: {
			title: 'On se connaît déjà ?',
			subtitle:
				'Si vous utilisez ChatGPT, Claude ou Gemini, il sait déjà des choses sur vous. Posez-lui la question avec ce prompt, puis collez sa réponse ici.',
			copyPrompt: 'Copier le prompt',
			prompt: 'Le prompt',
			open: (name: string) => `Ouvrir ${name}`,
			haveIt: 'Je l’ai',
			startFresh: 'Repartir de zéro',
			pasteTitle: 'Collez-la ici',
			pastePlaceholder: 'La réponse entière, bloc de code compris',
			sections: {
				instructions: 'Instructions',
				identity: 'Identité',
				career: 'Carrière',
				projects: 'Projets',
				preferences: 'Préférences',
				other: 'Autre'
			},
			remember: (n: number) => p(n, { one: `Retenir ${n} chose`, other: `Retenir ${n} choses` }),
			rememberThis: 'Retenir ceci',
			reading: 'Lecture…',
			saving: 'Enregistrement…',
			empty: 'Collez ce que l’autre assistant a répondu.',
			tooLong:
				'C’est trop long pour les souvenirs d’une seule personne. Collez seulement la réponse au prompt.',
			notAnExport:
				'Cela ne ressemble pas à la réponse au prompt. Collez la réponse entière, avec son bloc de code.',
			couldNotRead: (problem: string) => `Lecture impossible. ${problem}`,
			nothingFound:
				'Je n’ai rien trouvé sur vous là-dedans. Collez la réponse entière, avec son bloc de code.'
		},
		arrival: {
			thingsIKnow: (n: number) =>
				p(n, { one: 'chose que je sais de vous', other: 'choses que je sais de vous' })
		},
		fresh: {
			title: 'Un nouveau départ.',
			subtitle: "J'apprendrai à vous connaître au fil de nos échanges."
		}
	},

	login: {
		welcome: 'Bon retour',
		hint: 'Connectez-vous avec le compte qu’on vous a donné.',
		email: 'Adresse e-mail',
		password: 'Mot de passe',
		signingIn: 'Connexion…',
		forgot:
			'Mot de passe oublié ? Demandez à un administrateur de le réinitialiser dans Personnes, ou d’exécuter {command}.',
		tooManyAttempts: 'Trop de tentatives. Patientez une minute et réessayez.',
		wrongPassword: 'Adresse e-mail ou mot de passe incorrect.'
	},

	admin: {
		title: 'Modèles et clés',
		keys: 'Clés d’API',
		keysHint:
			'Partagées par tous les profils et conservées dans le fichier de configuration de nolune sur cet ordinateur. Une nouvelle clé est vérifiée auprès de son fournisseur avant d’être enregistrée, puis utilisée tout de suite. Pour un serveur de modèles à vous, comme Ollama ou LM Studio, ajoutez un fournisseur personnalisé.',
		purposes: {
			anthropic: 'Fait tourner les discussions et les automatisations sur les modèles Claude.',
			openai:
				'Fait tourner les discussions et les automatisations sur les modèles OpenAI, et crée les images de la page Images et celles que dessine l’agent.',
			openrouter:
				'Fait tourner les discussions et les automatisations sur les modèles que propose OpenRouter (Claude, GPT, Gemini, DeepSeek et bien d’autres), avec une seule clé et ses crédits.',
			xai: 'Fait tourner les discussions et les automatisations sur les modèles Grok de xAI.',
			firecrawl:
				'Permet à l’agent de chercher sur le web et de lire des pages. Sans clé, il utilise l’offre gratuite de Firecrawl, limitée chaque jour pour cet ordinateur.'
		},
		withoutIt: {
			anthropic:
				'Les discussions et les automatisations sur les modèles Claude cessent de fonctionner jusqu’à l’ajout d’une nouvelle clé.',
			openai:
				'Les discussions et les automatisations sur les modèles OpenAI cessent de fonctionner, et nolune ne peut plus créer d’images, jusqu’à l’ajout d’une nouvelle clé.',
			openrouter:
				'Les discussions et les automatisations sur les modèles OpenRouter cessent de fonctionner jusqu’à l’ajout d’une nouvelle clé.',
			xai: 'Les discussions et les automatisations sur les modèles Grok cessent de fonctionner jusqu’à l’ajout d’une nouvelle clé.',
			firecrawl:
				'Les recherches sur le web reviennent à l’offre gratuite de Firecrawl, avec sa limite quotidienne.'
		},
		savedInNolune: (hint: string | null) =>
			`Enregistrée dans nolune${hint ? `, se termine par ${hint}` : ''}`,
		fromEnv: (variable: string, hint: string | null) =>
			`Depuis la variable d’environnement ${variable}${hint ? `, se termine par ${hint}` : ''}`,
		notSet: 'Non définie',
		notSetFree: 'Non définie : offre gratuite limitée par jour',
		replace: 'Remplacer',
		pasteKey: (provider: string) => `Collez la clé d’API ${provider}`,
		keyLabel: (provider: string) => `Clé d’API ${provider}`,
		checkingKey: 'Vérification de la clé…',
		makeOneAt: 'Créez-en une sur {link}.',
		sameProject:
			'Utilisez une clé du même projet : les images et les PDF déjà envoyés dans les discussions y sont stockés, et ces discussions ne peuvent pas continuer sans eux.',
		sameWorkspace:
			'Utilisez une clé du même espace de travail : les images et les PDF déjà envoyés dans les discussions y sont stockés, et ces discussions ne peuvent pas continuer sans eux.',
		removeKeyTitle: (provider: string) => `Retirer la clé ${provider} ?`,
		useEnvInstead: (variable: string) =>
			`nolune utilisera à la place la clé de la variable d’environnement ${variable}.`,
		plan: 'Abonnement Claude',
		plans: 'Abonnements',
		plansHint:
			'Les discussions avec un préréglage d’abonnement utilisent l’abonnement de quelqu’un au lieu d’une clé d’API : l’abonnement Claude via Claude Code sur cet ordinateur, qui garde sa connexion ; l’abonnement ChatGPT via « Se connecter avec ChatGPT », dont nolune garde la connexion sur cet ordinateur. Les limites des abonnements supposent l’usage ordinaire d’une seule personne : gardez donc les automatisations chargées et les sous-agents sur un préréglage avec clé d’API.',
		claudePlanAbout: 'Pro ou Max, via Claude Code.',
		chatgptPlan: 'Abonnement ChatGPT',
		chatgptPlanAbout: 'Plus ou Pro, connecté avec ChatGPT.',
		chatgptSignIn: 'Continuer avec ChatGPT',
		chatgptContinueAs: (account: string) => `Continuer en tant que ${account}`,
		chatgptAnotherAccount: 'Utiliser un autre compte',
		chatgptSignInAgain: 'Se reconnecter',
		chatgptStarting: 'Démarrage…',
		signOut: 'Se déconnecter',
		chatgptOpen:
			'Ouvrez {link} et connectez-vous en autorisant nolune à utiliser votre abonnement ChatGPT.',
		chatgptSignInPage: 'la page de connexion de ChatGPT',
		chatgptHere:
			'Dans un navigateur sur cet ordinateur, c’est tout : cette page se met à jour dès que vous êtes connecté.',
		chatgptElsewhere:
			'Sur un autre appareil, la page vers laquelle ChatGPT vous renvoie ne se chargera pas. Copiez son adresse (elle commence par http://127.0.0.1) et collez-la ici :',
		chatgptFinish: 'Terminer',
		chatgptSignedIn:
			'Connecté. Les discussions avec un préréglage d’abonnement ChatGPT utilisent maintenant cet abonnement.',
		chatgptUsing:
			'Les discussions avec un préréglage d’abonnement ChatGPT utilisent cet abonnement. {link}',
		chatgptManageUsage: 'Gérer l’utilisation',
		chatgptNobody: 'Personne n’est connecté avec ChatGPT.',
		chatgptSignedOutLocally:
			'Déconnecté ici, mais OpenAI n’a pas pu être prévenu : par précaution, déconnectez nolune dans les réglages de ChatGPT.',
		chatgptSignOutTitle: 'Se déconnecter de ChatGPT ?',
		chatgptSignOutBody:
			'Les discussions avec un préréglage d’abonnement ChatGPT ne fonctionneront plus tant que personne ne se sera reconnecté.',
		signedOut: 'Déconnecté.',
		nolunePlan: 'Abonnement nolune',
		nolunePlanAbout:
			'Discussions, images et recherche dans la mémoire avec un abonnement à nolune, sans clé d’API.',
		nolunePlanLink: 'Associer',
		nolunePlanStarting: 'Obtention d’un code…',
		nolunePlanCheck: 'Vérifier',
		nolunePlanUnlink: 'Dissocier',
		nolunePlanOpen:
			'Ouvrez {link} sur n’importe quel appareil, connectez-vous et vérifiez qu’il affiche ce code :',
		nolunePlanLinkPage: 'la page d’association de nolune',
		nolunePlanWaiting: 'Cette page continue d’elle-même dès que nolune est associé.',
		nolunePlanLinked:
			'Associé. Les discussions avec un préréglage d’abonnement nolune utilisent maintenant cet abonnement.',
		nolunePlanNoPlan:
			'Associé à un compte qui n’a pas encore d’abonnement. Abonnez-vous sur le site de nolune : les limites s’afficheront ici dès qu’il aura commencé.',
		nolunePlanSubscribe: 'S’abonner',
		nolunePlanPaymentFailed:
			'Le dernier paiement n’est pas passé. Stripe réessaie dans les jours qui viennent, et l’abonnement garde ses crédits restants d’ici là ; une nouvelle carte sur le site de nolune règle le problème.',
		nolunePlanChangeCard: 'Changer de carte',
		nolunePlanNotLinked: 'nolune n’est associé à aucun abonnement nolune.',
		nolunePlanUnlinked: 'Dissocié.',
		nolunePlanUnlinkedLocally:
			'Dissocié ici, mais l’API de nolune n’a pas pu être prévenue : l’association prend fin d’elle-même si elle n’est pas utilisée.',
		nolunePlanUnlinkTitle: 'Dissocier l’abonnement nolune ?',
		nolunePlanUnlinkBody:
			'Les discussions avec un préréglage d’abonnement nolune ne fonctionneront plus tant que nolune ne sera pas de nouveau associé.',
		notAt: 'Introuvable à {path}, où {command} indique qu’il se trouve.',
		notInstalled: 'Pas installé sur cet ordinateur.',
		checkSignIn: 'Vérifier la connexion',
		install:
			'Dans un terminal sur cet ordinateur, exécutez {setup} : cela installe Claude Code avec l’installateur d’Anthropic et le connecte à votre compte Claude, en demandant d’abord. Ou installez-le vous-même, puis lancez {claude} et connectez-vous :',
		copyCommand: 'Copier la commande',
		signIn:
			'Pour vous connecter, exécutez {setup} dans un terminal sur cet ordinateur, ou lancez-y {claude} et utilisez {login} avec votre compte Claude.',
		models: 'Modèles',
		modelsHint:
			'Les préréglages sont partagés par tous les profils. Les nouvelles discussions commencent avec celui par défaut. Modifier ou retirer un préréglage ne change pas les discussions qui l’utilisent déjà.',
		presetDetails: (provider: string, model: string, context: string, overridden: boolean) =>
			`${provider} / ${model} · contexte ${context}${overridden ? ' (personnalisé)' : ''}`,
		makeDefault: 'Définir par défaut',
		editPreset: (name: string) => `Modifier ${name}`,
		noPresets: 'Aucun préréglage pour l’instant.',
		addModel: {
			title: 'Ajouter un modèle',
			provider: 'Fournisseur',
			model: 'Modèle',
			name: 'Nom',
			optional: '(facultatif)',
			namePlaceholder: 'L’identifiant du modèle et le fournisseur',
			contextWindow: 'Fenêtre de contexte',
			contextTokens: 'Fenêtre de contexte en tokens',
			auto: 'Auto',
			autoWith: (size: string) => `Auto · ${size}`,
			unknown: 'inconnue',
			custom: 'Personnalisée',
			tokensPlaceholder: 'Tokens, p. ex. 272k',
			tokens: (n: number) => `${n.toLocaleString('fr')} tokens.`,
			typeTokens: 'Saisissez un nombre de tokens, comme 272k ou 272000.',
			autoContext: {
				anthropic: 'Auto utilise la fenêtre qu’Anthropic indique pour le modèle.',
				openai:
					'OpenAI ne l’indique pas : Auto ne connaît que celle de ses modèles phares (1,05M depuis GPT-5.4).',
				openrouter:
					'Auto utilise la fenêtre qu’OpenRouter indique pour le modèle et son fournisseur principal.',
				xai: 'Auto utilise la fenêtre qu’xAI indique pour le modèle.',
				'custom-openai':
					'Auto utilise la fenêtre que le serveur indique pour le modèle, s’il en indique une (vLLM le fait) ; sinon elle reste inconnue.',
				'custom-anthropic':
					'Auto utilise la fenêtre que le serveur indique pour le modèle, s’il en indique une (vLLM le fait) ; sinon elle reste inconnue.',
				'claude-plan':
					'Claude Code ne l’indique pas : Auto ne connaît que ses modèles à 1M de contexte.',
				'chatgpt-plan':
					'Auto utilise la fenêtre que ChatGPT indique pour le modèle, s’il en indique une ; sinon elle reste inconnue.',
				'nolune-plan':
					'Auto utilise la fenêtre qu’OpenRouter indique pour le modèle et son fournisseur principal, l’abonnement nolune lui transmettant les requêtes.'
			},
			onPlan: 'Utilise l’abonnement Pro ou Max auquel Claude Code est connecté.',
			noClaudeCode: 'Claude Code n’est pas encore installé : voir « Abonnement Claude » plus haut.',
			onChatGptPlan:
				'Utilise l’abonnement ChatGPT de la personne connectée avec ChatGPT, plus haut.',
			noChatGpt:
				'Personne n’est encore connecté avec ChatGPT : voir « Abonnement ChatGPT » plus haut.',
			onNolunePlan: 'Fonctionne avec l’abonnement nolune auquel ce nolune est associé (plus haut).',
			noNolunePlan:
				'nolune n’est encore associé à aucun abonnement nolune : voir « Abonnement nolune » plus haut.',
			onKey: (provider: string) => `Utilise la clé d’API ${provider}.`,
			noKey: (provider: string) =>
				`Pas encore de clé d’API ${provider} : ajoutez-en une dans « Clés d’API » plus haut.`,
			onCustom: (api: string, url: string) =>
				`Utilise ${url}, par son API ${api}. Le modèle doit savoir appeler des outils ; les images et les PDF lui parviennent sous forme de chemins.`,
			customGone: 'Ce fournisseur personnalisé a été retiré : choisissez-en un autre.',
			asking: (source: string) => `Demande de ses modèles à ${source}…`,
			listProblem: (problem: string) => `${problem} Vous pouvez quand même saisir un identifiant.`,
			couldNotList: (status: number) => `nolune n’a pas pu obtenir les modèles (${status}).`,
			unreachable: 'nolune est injoignable.',
			checkingClaude: 'Vérification de Claude Code…',
			checkingModel: 'Vérification du modèle…',
			saving: 'Enregistrement…',
			pick: 'Choisissez un modèle',
			search: 'Recherchez ou saisissez un identifiant de modèle',
			use: 'Utiliser {model}',
			typeId: 'Saisissez l’identifiant du modèle ci-dessus.',
			added: (name: string) => `${name} a été ajouté.`,
			saved: (name: string) =>
				`${name} a été enregistré. Les discussions qui l’utilisent déjà restent comme elles étaient.`,
			invalidContext: 'La fenêtre de contexte doit être un nombre de tokens, comme 272k ou 272000.'
		},
		savedWorks: 'Enregistrée. Elle fonctionne.',
		savedWarning: (warning: string) => `Enregistrée. ${warning}`,
		claudeNoAnswer: 'Claude Code n’a pas répondu.',
		removed: 'Retirée.',
		newDefault: (name: string) => `Les nouvelles discussions commencent maintenant avec ${name}.`,
		presetRemoved: 'Retiré. Les discussions existantes continuent de fonctionner.',
		/** Custom providers: model servers of the family's own, listed with the API keys. */
		customProviders: {
			add: 'Ajouter un fournisseur personnalisé',
			addTitle: 'Ajouter un fournisseur personnalisé',
			addHint:
				'Un serveur de modèles à vous, comme Ollama, LM Studio ou oMLX sur cet ordinateur, ou vLLM sur une machine avec des GPU. Il apparaît sous son nom dans Ajouter un modèle.',
			about: (api: string) => `Votre propre serveur de modèles, par son API ${api}.`,
			apis: { openai: 'OpenAI', anthropic: 'Anthropic' },
			change: 'Modifier',
			name: 'Nom',
			namePlaceholder: 'Ollama',
			api: 'API',
			apiHints: {
				openai:
					'La Responses API d’OpenAI : Ollama, LM Studio, vLLM, LiteLLM. La recherche dans la mémoire peut prendre ses embeddings.',
				anthropic: 'La Messages API d’Anthropic : Ollama, LM Studio, le serveur de llama.cpp, oMLX.'
			},
			address: 'Adresse',
			addressHint:
				'Ollama écoute sur http://localhost:11434 et LM Studio sur http://localhost:1234. nolune lui demande ses modèles pour le vérifier.',
			key: 'Clé',
			keyOptional: '(s’il en demande une)',
			keyKept: 'Enregistrée. Laissez vide pour la garder.',
			withKey: (hint: string | null) => (hint ? `clé se terminant par ${hint}` : 'avec une clé'),
			noKey: 'sans clé',
			checking: 'Vérification…',
			works: (n: number) =>
				`Enregistré. Il propose ${n} ${p(n, { one: 'modèle', other: 'modèles' })}.`,
			unchecked: (problem: string) => `Enregistré sans vérification : ${problem}`,
			needName: 'Donnez-lui un nom, comme Ollama ou GPU box.',
			needAddress: 'Indiquez son adresse, en commençant par http:// ou https://.',
			removeTitle: (name: string) => `Retirer ${name} ?`,
			removeBody:
				'Les discussions et automatisations sur ses modèles cessent de fonctionner jusqu’à ce qu’elles passent à un autre modèle.',
			usedBy: (names: string) => `Ces préréglages l’utilisent : ${names}.`
		},
		/** Memory search by meaning: where its embeddings come from. */
		embeddings: {
			title: 'Recherche dans la mémoire',
			hint: 'nolune retrouve aussi les faits de la mémoire par leur sens, pas seulement par leurs mots, et d’une langue à l’autre. Pour cela, chaque fait est envoyé une fois là où sont calculés les embeddings, et chaque message à son envoi ; un serveur sur cet ordinateur les garde ici. Commun à tous les profils.',
			name: 'Recherche par le sens',
			using: (source: string) => `Utilise ${source}.`,
			off: 'Désactivée : la mémoire est cherchée par mots seulement.',
			noKeys:
				'Pas encore de clé OpenAI ni OpenRouter : la mémoire est cherchée par mots seulement.',
			noKey: (provider: string) =>
				`Pas encore de clé ${provider} : la mémoire est cherchée par mots seulement. Ajoutez-en une dans Clés d’API, plus haut.`,
			customGone:
				'Ce fournisseur personnalisé a été retiré : la mémoire est cherchée par mots seulement.',
			change: 'Modifier',
			source: 'Embeddings de',
			modes: {
				auto: 'Auto',
				openai: 'OpenAI',
				openrouter: 'OpenRouter',
				off: 'Désactivée'
			},
			autoNote:
				'text-embedding-3-small d’OpenAI avec la clé OpenAI, sinon le même modèle via OpenRouter.',
			withKey: (provider: string) => `Avec la clé d’API ${provider}.`,
			customNote: (url: string) => `Un modèle qu’il propose à ${url}, par son API OpenAI.`,
			offNote: 'La mémoire est cherchée par mots seulement, et aucun fait n’est envoyé nulle part.',
			model: 'Modèle',
			customModel: 'Son nom là-bas, comme nomic-embed-text',
			checking: 'Vérification…',
			works: 'Enregistré. Ça fonctionne ; les faits sont traités en arrière-plan.',
			wordsOnly: 'Enregistré. La mémoire est cherchée par mots seulement.',
			noAnswer: (problem: string) => `Enregistré, mais pas de réponse : ${problem}`,
			needModel: 'Indiquez le modèle à utiliser.'
		},
		commands: {
			title: 'Commandes',
			hint: 'L’agent travaille en lançant des commandes sur cet ordinateur, avec l’accès de ce compte à ses fichiers et à ses apps. En mode automatique, un modèle examine chaque commande avant qu’elle ne s’exécute et arrête ce qui pourrait nuire sans que personne l’ait demandé. Toutes les discussions le suivent, sauf si quelqu’un en règle une autrement avec le bouclier de sa zone de message ; seuls les administrateurs peuvent y désactiver la vérification.',
			modes: {
				auto: 'Mode automatique',
				unrestricted: 'Sans restriction'
			},
			choices: {
				auto: 'Automatique (recommandé)',
				unrestricted: 'Sans restriction (déconseillé)'
			},
			checkedByChat: 'Chaque commande est vérifiée par le modèle de la discussion.',
			checkedBy: (preset: string) => `Chaque commande est vérifiée par ${preset}.`,
			presetGone:
				'Le modèle choisi pour les vérifications a été supprimé : chaque discussion vérifie donc ses commandes avec son propre modèle.',
			unrestrictedStatus: 'Les commandes s’exécutent sans vérification.',
			change: 'Modifier',
			mode: 'Mode',
			autoNote:
				'Les commandes qui ne font que regarder s’exécutent tout de suite. Les autres sont d’abord vérifiées ; une commande bloquée ne s’exécute pas, et nolune explique ce qu’il voulait faire pour que quelqu’un puisse donner son accord.',
			unrestrictedNote:
				'Chaque commande s’exécute telle que l’agent l’a écrite, sans rien pour arrêter une erreur, ni une page web ou un e-mail qui le pousse à faire quelque chose. Seulement pour qui surveille de près.',
			checker: 'Vérifiée par',
			chatModel: 'Le modèle de la discussion',
			checkerNote:
				'Un modèle rapide et compétent garde les discussions fluides : chaque commande qui fait plus que regarder lui coûte une courte requête.',
			saved: 'Enregistré. S’applique dès la prochaine commande.'
		},
		idleCompaction: {
			title: 'Discussions calmes',
			hint: 'Quand une discussion est calme depuis un moment, le modèle peut la résumer, pour que sa prochaine réponse lise le résumé plutôt que toute la discussion : plus rapide et moins cher. La discussion montre toujours tout. Seules les discussions de plus d’environ 20 000 tokens sont résumées, et aucune sur l’abonnement Claude, dont Claude Code résume les siennes.',
			modes: { off: 'Désactivé', on: 'Activé' },
			offStatus:
				'Les discussions ne sont résumées que lorsqu’elles approchent de la fenêtre du modèle, ou quand quelqu’un le demande.',
			onStatus: (minutes: number) =>
				`Les discussions sont résumées après ${p(minutes, { one: `${minutes} minute calme`, other: `${minutes} minutes calmes` })}.`,
			change: 'Modifier',
			mode: 'Résumer les discussions calmes',
			minutes: 'Minutes sans message',
			cacheNote:
				'En dessous de 60 minutes, le résumé lit la discussion depuis le cache du prompt, ce qui coûte peu ; au-delà, il relit toute la discussion.',
			invalid: (max: number) => `Un nombre entier de minutes, de 1 à ${max}.`,
			saved: 'Enregistré. Cela s’applique aux discussions à partir de leur prochain moment calme.'
		}
	},

	/**
	 * Connected services, for admins: MCP servers, other apps' and services' tools, which the agent
	 * uses with `nolune mcp`.
	 */
	services: {
		title: 'Services connectés',
		hint: 'Les serveurs MCP donnent à l’agent les outils d’autres applications et services, comme un agenda, GitHub, Notion ou la maison connectée. Les nouvelles discussions reçoivent leurs outils à côté des siens (une discussion en cours, quand quelqu’un recharge ses outils), et le mode auto vérifie chaque appel comme une commande. Tous les profils les ont, sauf si vous en choisissez certains.',
		add: 'Connecter un serveur',
		addTitle: 'Connecter un serveur MCP',
		addHint:
			'Ses instructions disent quoi indiquer : la commande qui le lance sur cet ordinateur, ou son adresse, et la clé dont il a besoin.',
		name: 'Nom',
		namePlaceholder: 'github',
		nameHint:
			'Le nom que l’agent lui donne : lettres minuscules et chiffres, comme github ou home-assistant.',
		kind: 'Comment nolune le joint',
		kinds: { stdio: 'Une commande', remote: 'Une adresse' },
		command: 'Commande',
		commandPlaceholder: 'npx -y @modelcontextprotocol/server-filesystem ~/Documents',
		commandHint:
			'Telle que vous la taperiez dans un terminal. Elle s’exécute sur cet ordinateur avec les accès de ce compte, et trouve les programmes là où les commandes de l’agent les trouvent.',
		address: 'Adresse',
		addressHint: 'Son adresse MCP, qui se termine souvent par /mcp.',
		transport: 'Protocole',
		transports: { http: 'Streamable HTTP', sse: 'SSE (anciens serveurs)' },
		env: 'Variables d’environnement',
		envHint: 'Une par ligne, sous la forme NOM=valeur : les clés et jetons dont il a besoin.',
		headers: 'En-têtes',
		headersHint: 'Un par ligne, sous la forme Nom: valeur, comme Authorization: Bearer …',
		ifNeeded: '(s’il en demande)',
		secretsKept: (names: string[]) =>
			`Enregistrées : ${list(names)}. Laissez vide pour les garder.`,
		description: 'À quoi il sert',
		optional: '(facultatif)',
		descriptionPlaceholder: 'Les agendas de la famille',
		descriptionHint:
			'Quelques mots pour l’agent, pour qu’il sache quand l’utiliser. Laissé vide, nolune reprend ce que le serveur dit de lui-même.',
		profiles: 'Profils',
		profilesHint:
			'Seuls les profils que vous choisissez l’ont. Si vous n’en choisissez aucun, tous l’ont.',
		everyProfile: 'Dans tous les profils',
		onlyIn: (names: string[]) => `Seulement dans ${list(names)}`,
		keys: (names: string[]) => `avec ${list(names)}`,
		noKeys: 'sans clés',
		connecting: 'Connexion…',
		check: 'Vérifier',
		checking: 'Vérification…',
		change: 'Modifier',
		works: (n: number, names: string) =>
			`Il fonctionne : ${n} ${p(n, { one: 'outil', other: 'outils' })}${names ? ` (${names})` : ''}.`,
		unchecked: (problem: string) => `Enregistré, mais nolune n’a pas pu s’y connecter. ${problem}`,
		taken: (name: string) => `Il y a déjà un serveur appelé ${name}.`,
		needCommand: 'Indiquez la commande qui le lance.',
		needAddress: 'Indiquez son adresse, en commençant par http:// ou https://.',
		badEnv: (line: string) => `« ${line} » n’est pas de la forme NOM=valeur.`,
		badHeader: (line: string) => `« ${line} » n’est pas de la forme Nom: valeur.`,
		broken: (problem: string) => `Ses réglages dans config.json sont endommagés : ${problem}`,
		disconnect: 'Déconnecter',
		removeTitle: (name: string) => `Déconnecter ${name} ?`,
		removeBody:
			'L’agent ne peut plus utiliser ses outils, et nolune oublie ses réglages, ses clés et sa connexion.',
		removed: 'Déconnecté.',
		signIn: 'Se connecter',
		signOut: 'Se déconnecter',
		signedInState: 'connecté',
		needsSignIn: 'quelqu’un doit se connecter',
		signInFirst:
			'Enregistré. Quelqu’un doit se connecter : appuyez sur Se connecter, et l’agent aura ses outils.',
		signedIn: (n: number) => `Connecté. Il a ${n} ${p(n, { one: 'outil', other: 'outils' })}.`,
		signedInNoTools:
			'Connecté, mais nolune n’a pas encore pu lister ses outils. Appuyez sur Vérifier pour savoir pourquoi.',
		signedOut: 'Déconnecté : nolune a oublié ses jetons.',
		signInApp: 'Application de connexion',
		signInAppHint:
			'Seulement pour un service qui demande d’enregistrer d’abord une application : son identifiant client et son secret. La plupart laissent nolune s’enregistrer lui-même.',
		clientId: 'Identifiant client',
		clientSecret: 'Secret client',
		clientSecretKept: 'Enregistré. Laissez vide pour le garder.'
	},

	/** The page signing in to an MCP server comes back to, for someone who isn't an admin here. */
	mcpSignIn: {
		doneTitle: (name: string) => `Connecté à ${name}`,
		done: (n: number) =>
			`nolune peut maintenant utiliser ${n} ${p(n, { one: 'outil', other: 'outils' })} de ce service. Vous pouvez fermer cet onglet.`,
		doneNoTools:
			'nolune n’a pas encore pu lister ses outils : un administrateur peut le vérifier dans Services connectés. Vous pouvez fermer cet onglet.',
		failedTitle: 'La connexion n’a pas abouti',
		denied: 'La connexion a été refusée ou annulée.',
		back: 'Aller aux Services connectés'
	},

	people: {
		title: 'Personnes',
		hint: 'Tous ceux qui peuvent se connecter à nolune. Toute personne ayant un compte peut faire faire n’importe quoi à l’agent sur cet ordinateur : n’ajoutez que des personnes de confiance. Pour partager un profil avec quelqu’un, ajoutez-le dans Personnes et profil de ce profil.',
		accounts: 'Comptes',
		you: 'Vous',
		admin: 'Admin',
		resetPassword: 'Réinitialiser le mot de passe',
		makeAdmin: 'Rendre administrateur',
		removeAdmin: 'Retirer les droits d’admin',
		resetTitle: (name: string) => `Réinitialiser le mot de passe de ${name} ?`,
		resetBody:
			'nolune crée un nouveau mot de passe et l’affiche une seule fois. L’ancien ne fonctionne plus ; les appareils déjà connectés le restent.',
		reset: 'Réinitialiser',
		newPassword: (name: string) =>
			`Le nouveau mot de passe de ${name}. Il n’est affiché que cette fois : envoyez-le-lui.`,
		nowAdmin: (name: string) => `${name} est maintenant administrateur.`,
		noLongerAdmin: (name: string) => `${name} n’est plus administrateur.`,
		removeTitle: (name: string) => `Retirer ${name} ?`,
		removeBody:
			'Cette personne est déconnectée et ne peut plus se connecter. Ses messages restent dans les discussions partagées, et un profil dont elle est le seul membre reste sur cet ordinateur, sans personne. C’est irréversible.',
		removed: (name: string) => `${name} a été retiré.`,
		notYourself: 'Impossible sur votre propre compte. Demandez à un autre administrateur.',
		gone: 'Ce compte n’existe plus.',
		add: 'Ajouter une personne',
		addHint:
			'nolune crée son mot de passe et l’affiche une seule fois, pour que vous le lui envoyiez avec l’adresse. Ou envoyez un lien d’invitation, plus bas, pour qu’elle choisisse le sien.',
		name: 'Nom',
		namePlaceholder: 'Anna',
		email: 'E-mail',
		emailPlaceholder: 'anna@example.com',
		makeThemAdmin: 'Administrateur',
		adminHint: 'Les administrateurs gèrent les modèles, les clés et les personnes.',
		adding: 'Ajout…',
		added: (name: string) =>
			`${name} a été ajouté. Envoyez-lui l’adresse et ce mot de passe ; il n’est affiché que cette fois.`,
		address: 'Adresse',
		password: 'Mot de passe',
		copyAddress: 'Copier l’adresse',
		copyPassword: 'Copier le mot de passe',
		invites: 'Liens d’invitation',
		invitesHint: (days: number) =>
			`Un lien permet à quelqu’un de créer son propre compte : il choisit son nom, son e-mail et son mot de passe, donc aucun mot de passe n’est à envoyer. Chaque lien sert une fois, pendant ${days} jours, et crée un compte ordinaire.`,
		newInvite: 'Créer un lien d’invitation',
		inviteFor: 'Pour qui',
		optional: '(facultatif)',
		inviteForPlaceholder: 'Mamie',
		inviteForHint: 'Son nom est déjà rempli dans le formulaire. Il peut le changer.',
		create: 'Créer',
		creating: 'Création…',
		inviteCreated: (name: string | null) =>
			`${name ? `Envoyez ce lien à ${name}` : 'Envoyez ce lien à la personne'}. Il n’est affiché que cette fois.`,
		copyLink: 'Copier le lien',
		noInvites: 'Aucun lien d’invitation en attente.',
		inviteTitle: (name: string | null) => (name ? `Pour ${name}` : 'Lien d’invitation'),
		inviteDetails: (by: string | null, until: string) =>
			`${by ? `Créé par ${by}` : 'Créé sur cet ordinateur'} · valable jusqu’au ${until}`,
		revoke: 'Révoquer',
		revoked: 'Révoqué. Le lien ne fonctionne plus.'
	},

	invite: {
		title: 'Rejoindre nolune',
		from: (name: string) => `${name} vous a invité.`,
		hint: 'Créez votre compte : vous vous connecterez avec cet e-mail et ce mot de passe.',
		name: 'Votre nom',
		nameHint:
			'Tout le monde dans vos profils le voit, et nolune le lit avec chaque message que vous envoyez.',
		email: 'Adresse e-mail',
		password: 'Mot de passe',
		passwordAgain: 'Confirmez le mot de passe',
		passwordHint: (min: number) =>
			`Au moins ${min} caractères, avec 3 parmi : minuscules, majuscules, chiffres et symboles. Ou 20 caractères ou plus, quels qu’ils soient.`,
		mismatch: 'Les mots de passe ne correspondent pas.',
		create: 'Créer le compte',
		creating: 'Création de votre compte…',
		until: (date: string) => `Ce lien est valable jusqu’au ${date}.`,
		goneTitle: 'Ce lien ne fonctionne plus',
		goneBody:
			'Il a déjà servi, il a expiré ou il a été révoqué. Demandez-en un nouveau à la personne qui vous l’a envoyé.',
		signIn: 'Se connecter',
		signedInTitle: (name: string) => `Vous êtes connecté en tant que ${name}`,
		signedInBody:
			'Ce lien sert à créer un nouveau compte. Envoyez-le à la personne à qui il est destiné, ou déconnectez-vous d’abord pour l’utiliser.',
		open: 'Ouvrir nolune'
	}
};
