"""Hourly station dispatch. Uniform hydraulic conditions within each interval."""
from pathlib import Path
import json
import numpy as np,pandas as pd
from scipy.optimize import linprog

def read():
    return json.loads(Path('data/station.json').read_text()),pd.read_csv('data/day.csv')
def specific(c):
    return c['rho']*c['g']*c['head_m']/(3.6e6*c['eta'])
def validate(c,d):
    keys='rho g head_m eta step_h capacity_m3 reserve_m3 start_m3 target_m3 limit_m3h limit_kW'.split()
    if not all(k in c and type(c[k]) in (int,float) and np.isfinite(c[k]) for k in keys):raise ValueError('Missing or nonnumeric parameter')
    if c.get('source')!='synthetic' or list(d.columns)!=['hour','demand_m3h','USD_kWh','source'] or list(d.hour)!=list(range(24)) or not d.source.eq('synthetic').all():raise ValueError('Require ordered synthetic 24-hour input')
    if not all(0<c[k] for k in keys if k not in ('reserve_m3','start_m3','target_m3')) or c['eta']>1 or c['step_h']!=1:raise ValueError('Invalid efficiency, hydraulic setting or hourly step')
    if not (0<=c['reserve_m3']<=c['start_m3']==c['target_m3']<=c['capacity_m3']):raise ValueError('Bad bounds or unequal day boundary')
    for col in ['demand_m3h','USD_kWh']:
        if not pd.api.types.is_numeric_dtype(d[col]) or not np.all(np.isfinite(d[col])) or (d[col]<0).any():raise ValueError('Missing or invalid '+col)
    if d.demand_m3h.sum()<=0:raise ValueError('Undefined specific energy with zero volume')
def solve(c,d):
    validate(c,d)
    a=specific(c);dt=c['step_h'];n=len(d)
    # q[0:24] m3/h, q_peak m3/h. Enforce both hydraulic and electrical limits.
    cap=min(c['limit_m3h'],c['limit_kW']/a)
    S=dt*np.tril(np.ones((n,n)))
    D=S@d.demand_m3h.values
    U=np.r_[np.c_[S,np.zeros(n)],np.c_[-S,np.zeros(n)],np.c_[np.eye(n),-np.ones(n)]]
    b=np.r_[D+c['capacity_m3']-c['start_m3'],c['start_m3']-c['reserve_m3']-D,np.zeros(n)]
    eq=np.r_[S[-1],0][None,:]
    target=[D[-1]+c['target_m3']-c['start_m3']]
    cost=np.r_[a*dt*d.USD_kWh.values,0]
    def lp(obj,u,rhs):
        r=linprog(obj,A_ub=u,b_ub=rhs,A_eq=eq,b_eq=target,bounds=(0,cap),method='highs')
        if not r.success:raise ValueError('Dispatch infeasible or solver failed: '+r.message)
        return r
    first=lp(cost,U,b)
    second=lp(np.r_[np.zeros(n),1],np.vstack([U,cost]),np.r_[b,first.fun])
    return second.x[:-1],float(first.fun)
def evaluate(c,d,q):
    validate(c,d)
    q=np.asarray(q,float); dt=c['step_h']; tol=1e-7
    if q.shape!=(24,) or not np.isfinite(q).all():raise ValueError('Invalid schedule')
    v=c['start_m3']; rows=[]
    for r,flow in zip(d.itertuples(),q):
        p=specific(c)*flow
        end=v+(flow-r.demand_m3h)*dt
        if not (-tol<=flow<=c['limit_m3h']+tol and p<=c['limit_kW']+tol):raise ValueError('Rate or power limit')
        if not c['reserve_m3']-tol<=end<=c['capacity_m3']+tol:raise ValueError('Storage bounds')
        rows.append([r.hour,r.demand_m3h,r.USD_kWh,v,flow,end,p,p*dt,p*dt*r.USD_kWh])
        v=end
    if abs(v-c['target_m3'])>tol:raise ValueError('End volume differs')
    return pd.DataFrame(rows,columns='hour demand_m3h USD_kWh open_m3 pump_m3h close_m3 power_kW energy_kWh cost_USD'.split())
def compare(c,d):
    q,opt=solve(c,d)
    plans={k:evaluate(c,d,f) for k,f in [('baseline',d.demand_m3h.values),('dispatch',q)]}
    rows=[]
    for name,g in plans.items():
        vol=g.pump_m3h.sum()*c['step_h']
        energy=g.energy_kWh.sum()
        rows.append(dict(plan=name,volume_m3=vol,energy_kWh=energy,peak_kW=g.power_kW.max(),
            kWh_m3=energy/vol,cost_USD=g.cost_USD.sum(),end_m3=g.close_m3.iloc[-1]))
    if abs(rows[1]['cost_USD']-opt)>1e-7:raise ValueError('Lost optimum')
    return plans,rows
def cases(c,d):
    yield 'nominal',c,d
    yield 'flat',c,d.assign(USD_kWh=.19)
    yield 'less_efficient',{**c,'eta':.65},d
    yield 'higher_demand',c,d.assign(demand_m3h=d.demand_m3h*1.10)
    yield 'higher_head',{**c,'head_m':c['head_m']*1.2},d


def check_optimality(c,d,g):
    q,minimum=solve(c,d)
    if abs(g.cost_USD.sum()-minimum)>1e-7:
        raise ValueError('Schedule lost minimum cost')
    if abs(g.pump_m3h.max()-q.max())>1e-7:
        raise ValueError('Schedule lost secondary minimum peak')
