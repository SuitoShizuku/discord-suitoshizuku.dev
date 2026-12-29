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
if(!fs.existsSync('database')) fs.mkdirSync('database');
const DB = {
    likes: new sqlite.DatabaseSync('./database/likes.db'),
    likes_add: ((arg: TableAtLikes) => {
        return DB.likes.prepare(`
            INSERT INTO urls (item_id, type, url, guild_id, channel_id, message_id, user_id, text, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(item_id) DO NOTHING;
            `).run(arg.item_id, arg.type, arg.url, arg.guild_id, arg.channel_id, arg.message_id, arg.user_id, arg.text, arg.date);
    }),
    likes_keys: (() => {
        return DB.likes.prepare(`SELECT item_id FROM urls`).all() as TableAtLikes[];
    }),
    init: (() => {
        DB.likes.exec(`
            CREATE TABLE IF NOT EXISTS urls (
                item_id TEXT PRIMARY KEY,
                type INTEGER NOT NULL,
                url TEXT NOT NULL,
                guild_id TEXT,
                channel_id TEXT NOT NULL,
                message_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                text TEXT NOT NULL,
                date INTEGER
            );
            `)
    })
};
type TableAtLikes = {
    item_id: string,
    type: number,
    url: string,
    guild_id: string,
    channel_id: string,
    message_id: string,
    user_id: string,
    text: string,
    date: number
};
type PickTuple<T, K extends readonly (keyof T)[]> = {
    [I in keyof K]: T[K[I]];
};

// Discord.js
import { ActivityType, Client, EmbedBuilder, Events, GatewayIntentBits, Options, Partials, type CacheType, type Interaction } from 'discord.js';
import { modRandFormatFlag, rand } from "./mod.js";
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
    if (!message.guild?.channels.cache.get(message.channelId)?.name.match(/好/)) return;
    const text: RegExpMatchArray | null = message.cleanContent.match(/https?:\/\/[\x21-\x7E]+/g);
    if (text?.length) {
        const matches = text.map((url) => url.replace(/[.,!?;:)'"\]>]+$/, ""))
        const message_id: string = message.id
        const guild_id: string | null = message.guildId
        const channel_id: string = message.channelId
        const user_id: string = message.author.id
        const date: number = message.createdAt.getTime()
        matches.forEach((url) => {
            const exclude_primary = DB.likes_keys().map((data) => data.item_id)
            const primary_key = rand(modRandFormatFlag.Str, 15, exclude_primary)
            // URLの一致パターンを正規表現リストにして、そのインデックスで種類を取る
            const type: number = Object.values({
                youtube: /^https?:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?[^\s]*v=[A-Za-z0-9_-]{11}[^\s]*|shorts\/[A-Za-z0-9_-]{11}(?:\?[^\s]*)?|live\/[A-Za-z0-9_-]{11}(?:\?[^\s]*)?)|youtu\.be\/[A-Za-z0-9_-]{11}(?:\?[^\s]*)?)$/,
                x: /^https?:\/\/(?:(?:www\.|mobile\.)?(?:x|twitter)\.com|(?:www\.)?(?:fxtwitter|vxtwitter|fixupx|twittx)\.com)\/[A-Za-z0-9_]+\/status\/\d+(?:\/(?:photo|video)\/\d+)?(?:\?[^\s]*)?$/,
                nicovideo: /^https?:\/\/(?:(?:www\.|sp\.)?nicovideo\.jp\/watch\/(?:sm|so|nm)\d+|nico\.ms\/(?:sm|so|nm)\d+)(?:\?[^\s]*)?$/,
                pixiv: /^https?:\/\/(?:www\.)?(?:pixiv|phixiv)\.net\/(?:(?:en\/)?artworks\/\d+|novel\/show\.php\?[^\s]*id=\d+[^\s]*)(?:\?[^\s]*)?$/,
                note: /^https?:\/\/note\.com\/[A-Za-z0-9_-]+\/n\/n[A-Za-z0-9]+(?:\?[^\s]*)?$/,
                qiita: /^https?:\/\/qiita\.com\/[A-Za-z0-9_-]+\/items\/[0-9a-f]+(?:\?[^\s]*)?$/,
                zenn: /^https?:\/\/zenn\.dev\/[A-Za-z0-9_-]+\/(?:articles|books|scraps)\/[A-Za-z0-9_-]+(?:\?[^\s]*)?$/,
                bluesky: /^https?:\/\/(?:(?:www\.)?bluesky|bsky)\.app\/profile\/[^/\s]+\/post\/[A-Za-z0-9]+(?:\?[^\s]*)?$/,
                misskey: /^https?:\/\/(?:www\.)?misskey\.io\/notes\/[A-Za-z0-9]+(?:\?[^\s]*)?$/,
                threads: /^https?:\/\/(?:www\.)?(?:threads|fixthreads)\.(?:net|com)\/@[A-Za-z0-9_.]+\/post\/[A-Za-z0-9_-]+(?:\?[^\s]*)?$/,
                instagram: /^https?:\/\/(?:www\.)?(?:instagram|ddinstagram|kkinstagram)\.com\/(?:p|reel)\/[A-Za-z0-9_-]+\/?(?:\?[^\s]*)?$/,
                tiktok: /^https?:\/\/(?:(?:www\.|vt\.|vm\.)?tiktok|(?:www\.)?(?:vxtiktok|tnktok))\.com\/(?:@[A-Za-z0-9_.]+\/video\/\d+|[A-Za-z0-9]+)\/?(?:\?[^\s]*)?$/,
                spotify: /^https?:\/\/(?:open\.|www\.)?spotify\.com\/(?:intl-[a-z]+\/)?(?:track|album|playlist|episode)\/[A-Za-z0-9]+(?:\?[^\s]*)?$/,
                appleMusic: /^https?:\/\/music\.apple\.com\/[a-z]{2}\/(?:album|song|playlist)\/[^/\s]+\/\d+(?:\?[^\s]*)?$/,
                soundcloud: /^https?:\/\/(?:www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+(?:\?[^\s]*)?$/,
                booth: /^https?:\/\/(?:[A-Za-z0-9_-]+\.)?booth\.pm\/(?:[a-z]{2}\/)?items\/\d+(?:\?[^\s]*)?$/,
                dlsite: /^https?:\/\/(?:www\.)?dlsite\.com\/[a-z]+\/work\/=\/product_id\/[A-Z]{2}\d+\.html(?:\?[^\s]*)?$/,
                amazon: /^https?:\/\/(?:(?:www\.)?amazon\.(?:co\.jp|com)\/(?:[^/\s]+\/)?(?:dp|gp\/product)\/[A-Z0-9]{10}(?:\/[^\s]*)?|amzn\.(?:asia|to)\/[A-Za-z0-9]+)(?:\?[^\s]*)?$/,
                syosetu: /^https?:\/\/ncode\.syosetu\.com\/n\d+[a-z]+(?:\/\d+)?\/?(?:\?[^\s]*)?$/,
                kakuyomu: /^https?:\/\/kakuyomu\.jp\/works\/\d+(?:\/episodes\/\d+)?(?:\?[^\s]*)?$/,
                github: /^https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/(?:issues|pull|discussions|blob|tree)\/[^\s]*)?$/,
                steam: /^https?:\/\/(?:(?:www\.)?steamcommunity\.com\/(?:sharedfiles\/filedetails\/\?[^\s]*id=\d+|app\/\d+)[^\s]*|store\.steampowered\.com\/app\/\d+(?:\/[^/\s]*)?\/?(?:\?[^\s]*)?)$/,
            }).findIndex((pattern) => url.match(pattern));
            DB.likes_add({
                item_id: primary_key,
                type: type,
                url: url,
                guild_id: guild_id ?? '',
                channel_id: channel_id,
                message_id: message_id,
                user_id: user_id,
                text: message.cleanContent,
                date: date
            })
        })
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