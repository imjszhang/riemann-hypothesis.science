"""Finite numerical experiments. Run from any directory with Python, numpy, scipy, mpmath."""
import csv, json, sys, platform
from pathlib import Path
from datetime import datetime, timezone
import mpmath as mp
import numpy as np
import scipy
from scipy.special import expi
from scipy.optimize import brentq

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "results"
OUT.mkdir(exist_ok=True)
events = []
def mark(stage):
    events.append({"utc":datetime.now(timezone.utc).isoformat(),"stage":stage})
    (OUT/"numerical_timeline.json").write_text(json.dumps(events,indent=2))
def table(name, fields, rows):
    with (OUT/name).open("w", newline="") as f:
        w = csv.writer(f); w.writerow(fields.split()); w.writerows(rows)
def smooth(t):
    return t/(2*np.pi)*(np.log(t/(2*np.pi))-1)+7/8
def em(s,N=160,M=18):
    """Euler–Maclaurin tail at N, with 2M-1 odd derivatives."""
    return (sum(n**(-s) for n in range(1,N)) + N**(1-s)/(s-1)+N**(-s)/2+
        sum(mp.bernpoly(2*k,0)/mp.factorial(2*k)*mp.rf(s,2*k-1)*N**(-s-2*k+1) for k in range(1,M+1)))
def main():
    mark("Numerical run started")
    ref = dict(line.split() for line in (ROOT/"sources/lmfdb.txt").read_text().splitlines() if line.strip())
    mp.mp.dps=45
    rows=[]
    for n in range(1,101):
        z=mp.zetazero(n)
        t=z.imag
        rows.append((n,mp.nstr(t,43),ref[str(n)],mp.nstr(abs(t-mp.mpf(ref[str(n)])),7),mp.nstr(abs(mp.zeta(z)),8)))
    table("zeros.csv","index height reference absolute_difference zeta_residual", rows)
    mark("100 indexed roots compared with the archived LMFDB decimal table")
    ts=np.array([float(r[1]) for r in rows])
    table("spacings.csv","left_index gap local_mean_normalized",((i+1,g,g*np.log((ts[i]+ts[i+1])/(4*np.pi))/(2*np.pi)) for i,g in enumerate(np.diff(ts))))
    T=np.arange(10,ts[-1],.25)
    table("count.csv","T indexed_count smooth_term difference",zip(T,np.searchsorted(ts,T),smooth(T),np.searchsorted(ts,T)-smooth(T)))
    mp.mp.dps=24
    line=[]
    for t in np.linspace(8,54,501):
        z=mp.zeta(mp.mpc(0.5,float(t))); line.append((t,float(z.real),float(z.imag),float(mp.siegelz(t))))
    table("critical_line.csv","t real imaginary Hardy_Z",line)
    roots=[brentq(lambda t:float(mp.siegelz(t)),a[0],b[0]) for a,b in zip(line,line[1:]) if a[-1]*b[-1]<0]
    table("brackets.csv","crossing_index bisected_height indexed_difference",((k+1,v,abs(v-ts[k])) for k,v in enumerate(roots)))
    sigma=np.linspace(0,1,49); h=np.linspace(10,36,131)
    grid=np.array([[complex(mp.zeta(mp.mpc(float(x),float(y)))) for x in sigma] for y in h])
    np.savez_compressed(OUT/"field.npz",sigma=sigma,t=h,real=grid.real,imag=grid.imag)
    mark("Critical strip grid and independent bracketed crossings evaluated")
    L=1000000
    sieve=np.ones(L+1,dtype=bool);sieve[:2]=False
    for p in range(2,int(L**.5)+1):
        if sieve[p]: sieve[p*p::p]=False
    primes=np.flatnonzero(sieve);count=sieve.cumsum(); weights=np.zeros(L+1)
    for p in primes:
        k=int(p)
        while k<=L:
            weights[k]=np.log(p); k*=int(p)
    psi=weights.cumsum()
    X=np.unique(np.r_[np.arange(2,501),np.geomspace(2,L,1600).astype(int),10**np.arange(1,7)])
    table("primes.csv","x pi li x_over_logx psi",zip(X,count[X],expi(np.log(X)),X/np.log(X),psi[X]))
    euler=[]
    for x in (1.25,1.5,2,3):
        logf=-np.log1p(-primes.astype(float)**(-x)).cumsum(); exact=float(mp.zeta(x))
        for K in (3,10,30,100,300,1000,3000,10000,30000,len(primes)):
            val=np.exp(logf[K-1]);euler.append((x,K,primes[K-1],val,exact,abs(val-exact)))
    table("euler.csv","sigma prime_count last_prime product zeta absolute_error",euler)
    mark("Prime sieve, Chebyshev sum and Euler products complete")
    fe=[]
    for prec in (20,30,40):
        with mp.workdps(prec):
            for a,b in [('0.25','7'),('0.5','13'),('0.8','27'),('1.3','4')]:
                s=mp.mpc(a,b)
                # Evaluate each side from separate Euler–Maclaurin sums.
                lhs=em(s); rhs=2**s*mp.pi**(s-1)*mp.sin(mp.pi*s/2)*mp.gamma(1-s)*em(1-s)
                fe.append((prec,a,b,mp.nstr(abs(lhs-rhs),8),mp.nstr(abs(lhs-mp.zeta(s)),8)))
    table("equation.csv","dps sigma t absolute_residual em_library_difference",fe)
    with mp.workdps(45):
        assert max(mp.mpf(r[3]) for r in rows)<mp.mpf('1e-27')
    assert len(roots)==len(ts[ts<=54]) and max(abs(np.array(roots)-ts[:len(roots)]))<1e-10
    assert count[L]==78498
    info={"python":platform.python_version(),"mpmath":mp.__version__,"numpy":np.__version__,"scipy":scipy.__version__,"roots":len(rows),"max_reference_difference":max(float(r[3]) for r in rows),"max_zero_residual":max(float(r[4]) for r in rows),"bracketed_crossings":len(roots),"max_bracket_difference":max(abs(np.array(roots)-ts[:len(roots)])),"prime_limit":L,"prime_count":int(count[L]),"mesh_shape":list(grid.shape),"reference_note":"LMFDB printed decimals. Differences are dominated by finite reference precision.","enumeration":"Index from mpmath; no independent completeness certificate."}
    (OUT/"summary.json").write_text(json.dumps(info,indent=2))
    mark("Numerical assertions passed")
if __name__=="__main__": main()

