/* Linux and macOS: everything the service starts ends with it, however it ends. */
#include <pthread.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/types.h>
#include <unistd.h>

/* There is no console to hide. */
int vein_hidden_console(void) { return 0; }

/* The worker watches its parent instead; see below. */
int vein_die_together(void) { return 0; }

static void *watch_parent(void *parent) {
  while (getppid() == (pid_t)(intptr_t)parent) sleep(1);
  /* Language servers and checks lead groups of their own. */
  char script[160];
  snprintf(script, sizeof script,
           "for g in $(ps -axo pgid=,ppid= | awk '$2 == %d && $1 != %d { print $1 }'); do kill -9 -$g; done", (int)getpid(), (int)getpid());
  if (system(script) != 0) fputs("vein-service: some programs it started may still run\n", stderr);
  kill(0, SIGKILL);
  return NULL;
}

/* Puts this process at the head of its own group, and ends the whole group within a second of its
 * parent ending. A process that cannot be told about that (macOS has no such signal) has to look.
 * Returns 0 on success. */
int vein_follow_parent(void) {
  pid_t parent = getppid();
  if (getpgrp() != getpid() && setpgid(0, 0) != 0) return -1;
  pthread_t thread;
  if (pthread_create(&thread, NULL, watch_parent, (void *)(intptr_t)parent) != 0) return -1;
  pthread_detach(thread);
  return 0;
}
