import os,subprocess,time,pathlib,shutil,tempfile
def web():
    return {int(line.split()[0]):line.split()[-1].split('/')[-1] for line in subprocess.check_output(['ps','ax','-o','pid=,comm='],text=True).splitlines() if 'com.apple.WebKit.' in line}
def measure(pids):
    return {int(p):[float(m)/1048576,float(cpu),float(w)] for p,m,cpu,w in [row.split() for row in subprocess.check_output(['build/usage',*map(str,pids)],text=True).splitlines()]}
before=web()
with tempfile.TemporaryDirectory(prefix='ContinuumBench-') as root:
    proc=subprocess.Popen(['build/Continuum.app/Contents/MacOS/Continuum'],stderr=subprocess.PIPE,text=True,env=dict(os.environ,CONTINUUM_QA='1',TMPDIR=root+'/'))
    try:
        time.sleep(6)
        pids={k:v for k,v in web().items() if k not in before}
        pids[proc.pid]='Host'
        first=measure(pids)
        start=time.monotonic()
        time.sleep(20)
        last=measure(pids)
        seconds=time.monotonic()-start
        assert proc.poll()==None
        for key in first.keys()&last.keys():
            x,y=first[key],last[key]
            print(pids[key],round(y[0],2),'MiB',round((y[1]-x[1])/seconds*100,4),'% CPU',round((y[2]-x[2])/seconds,2),'interrupt wakeups/sec')
        print('combined MiB',sum(x[0] for x in last.values()))
    finally:
        proc.terminate()
        proc.wait(timeout=8)
        for line in proc.stderr:
            if line.startswith('Test storage: '):
                folder=pathlib.Path(line.strip().split(': ',1)[1])
                if folder.name.startswith('Continuum-QA-') and folder.parent.resolve()==pathlib.Path(tempfile.gettempdir()).resolve():
                    shutil.rmtree(folder)
