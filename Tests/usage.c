#include <libproc.h>
#include <mach/mach_time.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
int main(int n,char**args){
  struct rusage_info_v6 info;
  mach_timebase_info_data_t tb;
  mach_timebase_info(&tb);
  for(int i=1;i<n;i++){
    int pid=atoi(args[i]);
    if(!proc_pid_rusage(pid,RUSAGE_INFO_V6,(rusage_info_t*)&info))
      printf("%d %llu %.8f %llu\n",pid,info.ri_phys_footprint,(info.ri_user_time+info.ri_system_time)*((double)tb.numer/tb.denom)/1e9,info.ri_interrupt_wkups);
  }
}
