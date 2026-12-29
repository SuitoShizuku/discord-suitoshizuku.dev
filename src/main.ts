// DotEnv
import dotenv from "dotenv";
const ENV = dotenv.config().parsed;
if (ENV) {
    ["BOT_TOKEN", "OWNER_DISCORD"].forEach((keyname) => {
        if (!Object.keys(ENV).includes(keyname)) {
            process.exit(`.envのキー${keyname}が見つかりません。`)
        };
    });
} else {
    process.exit(".envが見つかりません。");
};
// Import
import fs from 'fs';
import { pathToFileURL } from "url";
// DataBase
import sqlite from "node:sqlite";
const DB = {
    likes: new sqlite.DatabaseSync('./database/likes.db'),
    likes_add: (() => {
        return DB.likes.prepare(`
            INSERT INTO contents (message_id, content_type, content, guild_id, channel_id, user_id, post_date) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(message_id) DO UPDATE SET
                post_date = excluded.post_date
            `)
    }),
    init: (() => {
        DB.likes.exec(`
            CREATE TABLE IF NOT EXISTS contents (
                message_id TEXT PRIMARY KEY,
                content_type INTEGER NOT NULL,
                content TEXT NOT NULL,
                guild_id TEXT,
                channel_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                post_date INTEGER
            );
            `)
    })
};

const likes_url_type = {
    youtube : 1,
    niconico : 2
};
interface likes_url_type {
    youtube : 1,
    niconico : 2
};
// enum likes_url_type {
//     youtube = 1,
//     niconico = 2
// };

// Discord.js
import { ActivityType, Client, EmbedBuilder, Events, GatewayIntentBits, Options, Partials, type CacheType, type Interaction } from 'discord.js';
const client = new Client(
    {
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.DirectMessages,
            GatewayIntentBits.MessageContent,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildPresences,
            GatewayIntentBits.GuildMessageReactions
        ],
        partials: [
            Partials.Reaction,
            Partials.Message,
            Partials.Channel
        ], makeCache: Options.cacheWithLimits({
            ...Options.DefaultMakeCacheSettings,
            MessageManager: 50,
            PresenceManager: 0,
            ReactionManager: 0
        }),
        sweepers: {
            ...Options.DefaultSweeperSettings,
            messages: {
                interval: 300,
                lifetime: 600
            }
        }
    }
);

client.on(Events.MessageCreate, async message => {
    console.log('message catch')
    if (message.guild?.channels.cache.get(message.channelId)?.name.match(/好/)) {
        console.log(message.guild?.channels.cache.get(message.channelId)?.name.match(/好/))
        const text = message.cleanContent
        const matched_link = text.matchAll(/https:\/\/(www\.)?((youtu\.be\/|youtube\.com\/watch\?v=).{11}|nicovideo\.jp\/watch\/(s|n)m[0-9]+)/ig).toArray()
        if (matched_link.length) {
            matched_link.forEach((match_text) => {
                const message_id:string = message.id
                let content_type:number
                if(match_text[0].match(/youtube\.com|youtu\.be/)){
                    content_type = likes_url_type.youtube
                }else if(match_text[0].match(/niconico\.jp/)){
                    content_type = likes_url_type.niconico
                }else {
                    return
                }
                let content:string = match_text[0]
                const guild_id:string|null = message.guildId
                const channel_id:string = message.channelId
                const user_id:string = message.author.id
                const post_date:number = message.createdAt.getTime()
                DB.likes_add().run(message_id, content_type, content, guild_id, channel_id, user_id, post_date)
            })
        } else {
            return
        }
    }
});


/**
 * 
 * スラッシュコマンド
 * 
 */

// ファイルの読込み
const commands: any = {}
const commandFiles = fs.readdirSync(`${import.meta.dirname}/commands`).filter(file => file.endsWith('.js'))
commandFiles.forEach(async (file) => {
    const command = await import(`${pathToFileURL(import.meta.dirname)}/commands/${file}`)
    commands[command.default.data.name] = command.default;
})
// ディスコに読み込ませる
async function loadCommands() {
    console.log("インタラクションを読み込んでいます。")
    const data = []
    for (const commandName in commands) {
        data.push(commands[commandName].data)
    }
    await client.application?.commands.set(data)
    console.log("インタラクション読み込み済み")
}
// コマンドの動作
client.on(Events.InteractionCreate, async (interaction: Interaction<CacheType>) => {
    // スラッシュコマンド
    if (interaction.isCommand() || interaction.isUserContextMenuCommand() || interaction.isContextMenuCommand()) {
        try {
            commands[interaction.commandName].run(interaction)
        } catch (e) {
            const embed = new EmbedBuilder()
                .setTitle("コマンドエラー")
                .setDescription(`エラー:\`\`\`${String(e)}\`\`\`\n頻繁に発生する場合は<@!926338244222812250>に連絡してください`)
                .setColor('Red')
            return interaction.reply({ embeds: [embed], ephemeral: true })
        }
        // オートコンプリート
    } else if (interaction.isAutocomplete()) {
        try {
            commands[interaction.commandName].autocomplete(interaction)
        } catch (e) {
            console.log('Autocomplete Error:', e)
        }
        // モーダル送信
    } else if (interaction.isModalSubmit()) {
        const customId = interaction.customId
        if (customId.match(/:/)) {
            const nameId = customId.split(':') as [string, string]
            const namespace = nameId[0]
            if (namespace.match(/^commands/)) {
                const commandName = namespace.replace(/commands\./, '')
                commands[commandName].modalSubmit(interaction)
            }
        } else {
            console.log("ID付けが未定型なモーダルが送信されました。", customId)
            console.log(interaction)
        }
    }
});

client.once(Events.ClientReady, async () => {
    DB.init()
    console.log("データベース初期化済み")
    loadCommands()
    console.log("起動完了");
    client.user?.setPresence({
        activities: [{
            name: `${client.ws.eventNames().length}個のイベントを監視中`,
            type: ActivityType.Custom
        }],
        status: 'online'
    });
});

client.login(ENV.BOT_TOKEN);