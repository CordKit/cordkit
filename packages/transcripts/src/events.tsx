import type { DiscordSystemMessageType } from '@cordkit/react';
import { MessageType as Type } from 'discord-api-types/v10';
import type { DiscordMessageSource } from './discord';

type EventText = readonly [DiscordSystemMessageType, string, string];
const labels: Readonly<Partial<Record<number, EventText>>> = {
	[Type.RecipientAdd]: ['join', 'added a recipient', 'dodaje uczestnika'],
	[Type.RecipientRemove]: ['leave', 'removed a recipient', 'usuwa uczestnika'],
	[Type.Call]: ['call', 'started a call', 'rozpoczyna połączenie'],
	[Type.ChannelNameChange]: ['channel', 'renamed the channel', 'zmienia nazwę kanału'],
	[Type.ChannelIconChange]: ['channel', 'changed the channel icon', 'zmienia ikonę kanału'],
	[Type.ChannelPinnedMessage]: ['pin', 'pinned a message', 'przypina wiadomość'],
	[Type.UserJoin]: ['join', 'joined the server', 'dołącza do serwera'],
	[Type.GuildBoost]: ['boost', 'boosted the server', 'wspiera serwer'],
	[Type.GuildBoostTier1]: ['boost', 'boosted the server to level 1', 'podnosi poziom serwera do 1'],
	[Type.GuildBoostTier2]: ['boost', 'boosted the server to level 2', 'podnosi poziom serwera do 2'],
	[Type.GuildBoostTier3]: ['boost', 'boosted the server to level 3', 'podnosi poziom serwera do 3'],
	[Type.ChannelFollowAdd]: [
		'channel',
		'followed an announcement channel',
		'obserwuje kanał ogłoszeń',
	],
	[Type.GuildDiscoveryDisqualified]: [
		'notice',
		'Server discovery disabled',
		'Wyłączono odkrywanie serwera',
	],
	[Type.GuildDiscoveryRequalified]: [
		'notice',
		'Server discovery restored',
		'Przywrócono odkrywanie serwera',
	],
	[Type.GuildDiscoveryGracePeriodInitialWarning]: [
		'notice',
		'Server discovery warning',
		'Ostrzeżenie o widoczności serwera',
	],
	[Type.GuildDiscoveryGracePeriodFinalWarning]: [
		'notice',
		'Final server discovery warning',
		'Ostatnie ostrzeżenie o widoczności serwera',
	],
	[Type.ThreadCreated]: ['thread', 'started a thread', 'rozpoczyna wątek'],
	[Type.ThreadStarterMessage]: ['thread', 'Thread starter', 'Początek wątku'],
	[Type.GuildInviteReminder]: ['notice', 'Invite reminder', 'Przypomnienie o zaproszeniu'],
	[Type.AutoModerationAction]: ['moderation', 'AutoMod action', 'Działanie AutoModa'],
	[Type.RoleSubscriptionPurchase]: [
		'boost',
		'purchased a role subscription',
		'wykupuje subskrypcję roli',
	],
	[Type.InteractionPremiumUpsell]: ['notice', 'Premium offer', 'Oferta premium'],
	[Type.StageStart]: ['stage', 'started a stage', 'otwiera scenę'],
	[Type.StageEnd]: ['stage', 'ended a stage', 'kończy scenę'],
	[Type.StageSpeaker]: ['stage', 'became a speaker', 'zabiera głos'],
	[Type.StageRaiseHand]: ['stage', 'requested to speak', 'prosi o głos'],
	[Type.StageTopic]: ['stage', 'changed the stage topic', 'zmienia temat sceny'],
	[Type.GuildApplicationPremiumSubscription]: [
		'boost',
		'subscribed to an app',
		'subskrybuje aplikację',
	],
	[Type.GuildIncidentAlertModeEnabled]: [
		'moderation',
		'enabled security alerts',
		'włącza alerty bezpieczeństwa',
	],
	[Type.GuildIncidentAlertModeDisabled]: [
		'moderation',
		'disabled security alerts',
		'wyłącza alerty bezpieczeństwa',
	],
	[Type.GuildIncidentReportRaid]: ['moderation', 'reported a raid', 'zgłasza rajd'],
	[Type.GuildIncidentReportFalseAlarm]: [
		'moderation',
		'reported a false alarm',
		'zgłasza fałszywy alarm',
	],
	[Type.PurchaseNotification]: ['notice', 'Purchase notification', 'Powiadomienie o zakupie'],
	[Type.PollResult]: ['poll', 'Poll results', 'Wyniki ankiety'],
};

export function describeEvent(
	message: DiscordMessageSource,
	included: ReadonlyMap<string, DiscordMessageSource>,
	polish: boolean,
) {
	const type = message.type ?? Type.Default;
	const label = labels[type];
	const kind = label?.[0] ?? 'notice';
	const action = label?.[polish ? 2 : 1] ?? (polish ? 'Zdarzenie systemowe' : 'System event');
	const id = message.reference?.messageId;
	const link =
		id &&
		included.has(id) &&
		(type === Type.ChannelPinnedMessage ||
			type === Type.ThreadStarterMessage ||
			type === Type.PollResult);
	const detail = message.content.replace(/\|\|.*?\|\|/gs, '[spoiler]');
	if (!label && detail) return { type: kind, content: detail };
	return {
		type: kind,
		content: (
			<>
				{link ? (
					<a className="archive-pin-link archive-jump" href={`#msg-${id}`}>
						{action}
					</a>
				) : (
					action
				)}
				{detail && detail !== action && ` · ${detail}`}
			</>
		),
	};
}
