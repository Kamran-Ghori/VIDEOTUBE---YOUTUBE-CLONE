import mongoose from "mongoose";
import { Schema } from "mongoose";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { Video } from "./video.model.js";
const userSchema = new Schema({
    username:{
        type:String,
        required:true,
        unique:true,
        trim:true,
        unique:[true,"USERNAME ALREADY EXIST"],
        index:true,
    },
    email:{
        type:String,
        required:true,
        unique:[true,"EMAIL ALREADY EXIST"],
        match: [/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/, "Invalid email format"],
        trim:true,
    },
    fullname:{
        type:String,
        required:true,
        trim:true,
        index:true,
    },
    avatar:{
        type:String,
        required:true,
    },
    cover_image:{
        type:String,
    },
    watch_history:[
        {
            type:Schema.Types.ObjectId,
            ref:"Video" 
        }
    ],
    password:{
        type:String,
        required:[true, "password is required"],
        validate: {
        validator: function (value) {
          return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_\-#])[A-Za-z\d@$!%*?&_\-#]+$/.test(
            value
          );
        },
        message:
          "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&_-#).",
      },

    },

    refresh_tokens:{
        type:String
    }

},{timestamps : true})


userSchema.pre("save", async function(){
    if(!this.isModified("password"))return;
    this.password=await bcrypt.hash(this.password,10);
})

userSchema.methods.isPasswordCorrect = async function(password){
    return await bcrypt.compare(password,this.password);
}

userSchema.methods.generate_access_token = async function(){
    return  jwt.sign(
        {
            _id:this._id,
            email:this.email,
            username:this.username,
            fullname:this.fullname
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn:process.env.ACCESS_TOKEN_EXPIRATION
        }
    )
}

userSchema.methods.generate_refresh_token = async function(){
    return  jwt.sign(
        {
            _id:this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn:process.env.REFRESH_TOKEN_EXPIRATION
        }
    )
}

export const User = mongoose.model("User",userSchema);

