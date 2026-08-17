const async_handler=(fun)=> async (req,res,next)=>{
    try {
       return await fun(req,res,next);
    } catch (error) {
       next(error);
    }
}

export default async_handler;