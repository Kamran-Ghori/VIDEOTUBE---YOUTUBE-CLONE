import mongoose, { Schema } from "mongoose";
import { User } from "./user.model.js";

const subscription_schema = mongoose.Schema({
    subscribers:{
        type:Schema.Types.ObjectId,
        ref:User,
        required:true
    },
    channel:{
        
        type:Schema.Types.ObjectId,
        ref:User,
        required:true
    }
},{timestamps:true})

export const Subscription=mongoose.model('Subscription',subscription_schema);