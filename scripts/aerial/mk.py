from load import *
T=sys.argv[1];np.save(W+f'/m1{T}.npy',model(1,W+'/'+sys.argv[2]));np.save(W+f'/m3{T}.npy',model(3,W+'/'+sys.argv[2]))
