import { ApplicationIntegrationType, ChatInputCommandInteraction, EmbedBuilder, InteractionContextType, MessageFlags, SlashCommandBuilder, type CacheType } from "discord.js";

// コマンド定義
const data = new SlashCommandBuilder()
    .setName('ping')
    .setDescription("サーバーとDiscordAPIのPingを測定します。")
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .addBooleanOption((option) => option
        .setName('hide')
        .setDescription("非表示にするか否か")
    )
;

// コマンド処理
async function run(interaction: ChatInputCommandInteraction<CacheType>) {
    const hide = interaction.options.getBoolean('hide', false) ? MessageFlags.Ephemeral : undefined
    const ping = interaction.client.ws.ping
    const embed = new EmbedBuilder()
        .setDescription(`🏓Pong!\n\`${ping}\`ms`)
    if(ping > 2000){
        embed.setColor([255, 0, 0])
    } else if(ping <=0){
        embed.setColor([200, 200, 200])
    } else {
        embed.setColor([ping *0.4*0.32, (0-ping) *0.4*0.32, 0])
    }
    interaction.reply({embeds: [embed], flags: hide ? [hide] : [] })
}

export default { data, run }