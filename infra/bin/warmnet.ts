import {App} from 'aws-cdk-lib';
import {WarmNetStack} from '../lib/warmnet-stack';
const app=new App(); new WarmNetStack(app,'WarmNetStack',{env:{account:process.env.CDK_DEFAULT_ACCOUNT,region:process.env.CDK_DEFAULT_REGION||'ap-south-1'}});
