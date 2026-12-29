export enum modRandFormatFlag {
    str= 0b00001,
    STR= 0b00010,
    Num= 0b00100,
    Sym= 0b01000,
    etc= 0b10000,
    Str= 0b00011,
    ALL= 0b11111
};
export function rand(format:number, length:number, exclude: string[] = []):string {
    let shuffle_list:string[] = []
    if(format == 0){
        return ''
    }
    if(format & modRandFormatFlag.str){
        shuffle_list = shuffle_list.concat('abcdefghijklmnopqrstuvwxyz'.split(''));
    }
    if(format & modRandFormatFlag.STR){
        shuffle_list = shuffle_list.concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
    }
    if(format & modRandFormatFlag.Num){
        shuffle_list = shuffle_list.concat('0123456789'.split(''));
    }
    if(format & modRandFormatFlag.Sym){
        shuffle_list = shuffle_list.concat(',.;:!@#$%^&*-=_+'.split(''));
    }
    if(format & modRandFormatFlag.etc){
        shuffle_list = shuffle_list.concat('/\\\'"<>()[]{}|'.split(''));
    }
    let e = exclude
    e.push('')
    let result: string = ''
    for (let i = 0; e.includes(result); i++) {
        result = '';
        for (;result.length < length;) {
            result += shuffle_list[Math.floor(Math.random() * shuffle_list.length)]
        }
        if(i>1000){
            throw new Error("ランダム文字生成に1000回試行しましたが、全てに被りました。")
        };
    };
    return result
};