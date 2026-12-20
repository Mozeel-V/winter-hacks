import {App} from 'aws-cdk-lib';
import {AashrayStack} from '../lib/aashray-stack';
const app=new App(); new AashrayStack(app,'AashrayStack',{env:{account:process.env.CDK_DEFAULT_ACCOUNT,region:process.env.CDK_DEFAULT_REGION||'ap-south-1'}});
