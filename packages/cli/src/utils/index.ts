import { execa } from 'execa';
import { consola } from 'consola';
import createLogger from 'progress-estimator';
import gradientString from 'gradient-string';
import boxen from 'boxen';
import { mkdirSync } from 'fs';

export const  revertDefault = <T>(m :any) : T => m.default ?? m;

// 绘制logo
export const drawLogo = function(){
    const logo = `
 _  ___   _  ___        ____                 
 | |/ / \\ | |/ _ \\      | __ )  __ _ ___  ___ 
 | ' /|  \\| | | | |_____|  _ \\ / _\` / __|/ _ \\
 | . \\| |\\  | |_| |_____| |_) | (_| \\__ \\  __/
 |_|\\_\\| \\_|\\___/      |____/ \\__,_|___/\\___|
                                              `;
  const colored = gradientString(['orange', 'yellow']).multiline(logo);
  console.log(colored);
}

export const downLoadTemplate = async (gitUrl:string,targetDir:string) => {
    // 检查targetDir是否存在
    mkdirSync(targetDir,{recursive:true});
    // 检查git命令是否可用
    try{
        await execa('git',['--version']);
    }catch(e){
        consola.error('git命令不可用，请先安装git');
        return;
    }

    // 克隆仓库
    const gitCloneFunc = execa('git',['clone',gitUrl,targetDir])
    const logger = createLogger({
        spinner: {
          interval: 140,
          frames: ['🚶 ', '🏃 ']
        }
    });
    try{
        await logger(gitCloneFunc,'下载耗时：',{
            estimate:7000
        });
    }catch(e){
        consola.error('模板下载失败，请检查网络或git地址是否正确error:',e);
        return;
    }
    const welcomeMessage = gradientString(['cyan', 'magenta']).multiline(`
    Hello! 欢迎使用 knowledge-base-cli 创建您的知识库项目！
    🚀 一站式前端工程化工具
    📚 文档地址：https://knowledge-base.cn
    `); 
    console.log(boxen(welcomeMessage,{
        padding:1,
        margin:1,
        borderStyle:'round',
        borderColor:'cyan'
    }));
}