import sys,torch,numpy as np,pydicom
sys.path.insert(0,'.')
import torchvision.models.video as tv
from torch import nn
from safetensors.torch import load_file
from torchvision.transforms.functional import resize
W='w/'
M=torch.tensor([.485,.456,.406])[:,None,None,None];S=torch.tensor([.229,.224,.225])[:,None,None,None]
class Net(nn.Module):  # same modules and names as the authors' SyntaxLightningModule, lstm_mean
    def __init__(s,side,k):
        super().__init__(); s.model=tv.r3d_18(weights=None); s.model.fc=nn.Identity()
        s.lstm=nn.LSTM(input_size=512,hidden_size=128,proj_size=2,batch_first=True)
        s.load_state_dict(load_file(f'{W}{side}BinSyntax_R3D_fold0{k}_lstm_mean_post_best.safetensors'),strict=True); s.eval()
def read(f):  # authors' SyntaxDataset, inference branch
    v=pydicom.dcmread(f).pixel_array; assert v.ndim==3,v.shape
    if v.dtype==np.uint16: v=(v.astype(np.float32)*(255./int(v.max()))).clip(0,255).astype(np.uint8)
    else: v=v.astype(np.uint8)
    return v
def clip(v,n=32):
    while len(v)<n: v=np.concatenate([v,v])
    b=(len(v)-n)//2; return v[b:b+n]
def tens(v):
    x=torch.from_numpy(np.ascontiguousarray(v)).float()[None]/255.; x=resize(x,[256,256],antialias=True)
    return ((x.expand(3,-1,-1,-1)-M)/S)[None]
