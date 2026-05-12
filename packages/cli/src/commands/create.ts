import { defineCommand } from "citty";
import { drawLogo,downLoadTemplate } from "../utils/index";
import { resolve } from 'path';
import fs from 'fs-extra';
import {consola} from 'consola';

const templates = {
    '基础知识库模板':'git@github.com:TechDanniel/note-demo.git',
    '博客知识库模板':'git@github.com:TechDanniel/blog_template.git'
} as const

export default defineCommand({
    meta:{
        name:'init',
        description:'快速构建一个知识库项目'
    },
    args:{
        cwd:{
            type:'string',
            description:'项目创建路径',
            default:'.'
        },
        dirname:{
            type:'positional',
            description:'项目目录名称',
            default:''
        }
    },
    async run({args}){
        // 绘制logo
        drawLogo();

        // 解析目标路径
        const cwd = resolve(args.cwd)
        if(args.dirname){
          const targetDir = resolve(cwd,args.dirname);
          if(fs.existsSync(targetDir)){
            const isContinue = await consola.prompt('目标目录已存在，是否需要覆盖？',{
              type:'confirm',
            })
            if(!isContinue){
              consola.info('项目创建已取消');
              return;
            }
            consola.info('正在删除已存在的目录...');
            await fs.remove(targetDir);
            consola.success('目录删除完成');
          }
        }

        // 选择模板
        const templateNames = Object.keys(templates) as Array<keyof typeof templates>;
        const selectedTemplate = await consola.prompt('请选择项目模板', {
          type:'select',
          options: templateNames
        });
        if(!selectedTemplate){
            consola.error('未选择任何模板，项目创建已取消');
            return;
        }

        // 下载模板
        const gitUrl = templates[selectedTemplate];
        const targetDir = resolve(cwd,args.dirname || '');
        downLoadTemplate(gitUrl,targetDir);    
    }
});