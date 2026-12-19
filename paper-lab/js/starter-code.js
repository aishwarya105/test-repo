/* ---------------- Starter code ---------------- */
const CODE={
gd:String.raw`import numpy as np
# The Rosenbrock "banana" valley. Minimum at (1, 1).
def f(p): x, y = p; return (1 - x)**2 + 5*(y - x**2)**2
def grad(p):
    x, y = p
    return np.array([-2*(1 - x) - 20*x*(y - x**2), 10*(y - x**2)])

def sgd(p, lr=0.01, steps=300):
    losses = []
    for _ in range(steps):
        p = p - lr*grad(p); losses.append(f(p))
    return p, losses

def adam(p, lr=0.05, steps=300, b1=0.9, b2=0.999, eps=1e-8):
    m = np.zeros(2); v = np.zeros(2); losses = []
    for t in range(1, steps + 1):
        g = grad(p)
        m = b1*m + (1 - b1)*g          # momentum: average gradient
        v = b2*v + (1 - b2)*g*g        # scale: average squared gradient
        mh = m/(1 - b1**t); vh = v/(1 - b2**t)   # bias correction
        p = p - lr*mh/(np.sqrt(vh) + eps); losses.append(f(p))
    return p, losses

start = np.array([-1.5, 2.0])
p1, l1 = sgd(start.copy()); p2, l2 = adam(start.copy())
print("SGD  ends at", p1.round(3), "loss", round(l1[-1], 5))
print("Adam ends at", p2.round(3), "loss", round(l2[-1], 5))
plot(np.log10(np.array(l1) + 1e-9), np.log10(np.array(l2) + 1e-9), labels=["SGD log10 loss", "Adam log10 loss"])
`,
mlp:String.raw`import numpy as np
rng = np.random.default_rng(0)
# 200 points; class 1 if inside a circle
X = rng.uniform(-1, 1, (200, 2)); y = ((X**2).sum(1) < 0.4).astype(float)[:, None]
H = 8                                         # hidden units: try 1, 2, 8
W1 = rng.normal(0, 1, (2, H)); b1 = np.zeros(H)
W2 = rng.normal(0, 1, (H, 1)); b2 = np.zeros(1)
sig = lambda z: 1/(1 + np.exp(-z))
losses = []
for step in range(2000):
    h = np.tanh(X @ W1 + b1); p = sig(h @ W2 + b2)        # forward pass
    loss = -np.mean(y*np.log(p + 1e-9) + (1 - y)*np.log(1 - p + 1e-9)); losses.append(loss)
    dz2 = (p - y)/len(X)                                  # backward pass (chain rule)
    dW2 = h.T @ dz2; db2 = dz2.sum(0)
    dh = dz2 @ W2.T * (1 - h**2)
    dW1 = X.T @ dh; db1 = dh.sum(0)
    for P_, G in ((W1, dW1), (b1, db1), (W2, dW2), (b2, db2)): P_ -= 1.0*G
acc = ((p > 0.5) == y).mean()
print(f"final loss {loss:.3f}, accuracy {acc:.0%}")
plot(losses, labels=["training loss"])
`,
attn:String.raw`import numpy as np
rng = np.random.default_rng(1)
words = "the cat sat because it was tired".split()
d = 8
E = rng.normal(size=(len(words), d))          # token embeddings (random here)
Wq, Wk, Wv = (rng.normal(size=(d, d))/np.sqrt(d) for _ in range(3))
Q, K, V = E @ Wq, E @ Wk, E @ Wv
scores = Q @ K.T / np.sqrt(d)                 # how well each query matches each key
mask = np.triu(np.ones_like(scores), 1) * -1e9   # causal mask: no peeking ahead
def softmax(z):
    z = z - z.max(-1, keepdims=True); e = np.exp(z); return e/e.sum(-1, keepdims=True)
A = softmax(scores + mask)
out = A @ V                                   # each word becomes a weighted mix of values
np.set_printoptions(precision=2, suppress=True)
print("attention weights (each row sums to 1):"); print(A)
print("output shape:", out.shape)
plot(A[words.index("it")], labels=['what "it" attends to (x = word index)'])
`,
temp:String.raw`import numpy as np
tokens = ["Paris", "Lyon", "located", "a", "the", "beautiful", "London", "pizza"]
logits = np.array([6.0, 3.0, 2.8, 2.5, 2.0, 1.5, 1.0, -1.0])   # "The capital of France is ..."
def softmax(z, T=1.0):
    z = z/T; z = z - z.max(); e = np.exp(z); return e/e.sum()
for T in (0.3, 1.0, 2.0):
    p = softmax(logits, T)
    print(f"T={T}: " + ", ".join(f"{t} {q:.2f}" for t, q in zip(tokens, p)))
rng = np.random.default_rng(0)
print("10 samples at T=1.5:", " ".join(rng.choice(tokens, size=10, p=softmax(logits, 1.5))))
plot(softmax(logits, 0.5), softmax(logits, 1.0), softmax(logits, 2.0), labels=["T=0.5", "T=1", "T=2"])
`,
embed:String.raw`import numpy as np
# Hand-made embeddings. Dims: royalty, male(+)/female(-), city, country, french, italian
V = {"king": [1, 1, 0, 0, 0, 0], "queen": [1, -1, 0, 0, 0, 0], "man": [0, 1, 0, 0, 0, 0],
     "woman": [0, -1, 0, 0, 0, 0], "paris": [0, 0, 1, 0, 1, 0], "france": [0, 0, 0, 1, 1, 0],
     "rome": [0, 0, 1, 0, 0, 1], "italy": [0, 0, 0, 1, 0, 1]}
rng = np.random.default_rng(0)
V = {k: np.array(v, float) + rng.normal(0, .08, 6) for k, v in V.items()}
cos = lambda a, b: a @ b/np.linalg.norm(a)/np.linalg.norm(b)
def analogy(a, b, c):                 # a is to b as c is to ?
    target = V[b] - V[a] + V[c]
    return max((w for w in V if w not in (a, b, c)), key=lambda w: cos(V[w], target))
print("man : king :: woman :", analogy("man", "king", "woman"))
print("france : paris :: italy :", analogy("france", "paris", "italy"))
words = list(V); S = np.array([[cos(V[a], V[b]) for b in words] for a in words])
np.set_printoptions(precision=2, suppress=True); print(words); print(S)
`,
diffusion:String.raw`import numpy as np
T = 1000
betas = np.linspace(1e-4, 0.02, T)       # DDPM's linear noise schedule
abar = np.cumprod(1 - betas)             # how much signal survives to step t
x0 = np.array([1.0, -0.5])               # one "data point"
rng = np.random.default_rng(0)
for t in (0, 100, 300, 600, 999):
    eps = rng.normal(size=2)
    xt = np.sqrt(abar[t])*x0 + np.sqrt(1 - abar[t])*eps   # jump straight to step t
    print(f"t={t:4d}  signal kept {np.sqrt(abar[t]):.3f}  x_t = {xt.round(2)}")
plot(np.sqrt(abar), np.sqrt(1 - abar), labels=["signal scale", "noise scale"])
`,
scaling:String.raw`import numpy as np
# Chinchilla fit (Hoffmann et al. 2022): L(N, D) = E + A/N^a + B/D^b
E, A, B, a, b = 1.69, 406.4, 410.7, 0.34, 0.28
L = lambda N, D: E + A/N**a + B/D**b
C = 1e23                                  # compute budget in FLOPs, C ~ 6*N*D
Ns = np.logspace(8, 12, 200); Ds = C/(6*Ns)
losses = L(Ns, Ds); i = losses.argmin()
print(f"best: {Ns[i]:.2e} params on {Ds[i]:.2e} tokens ({Ds[i]/Ns[i]:.0f} tokens/param), loss {losses[i]:.3f}")
plot(losses, labels=["loss vs model size (1e8 to 1e12, log-spaced) at fixed compute"])
`,
lora:String.raw`import numpy as np
rng = np.random.default_rng(0)
d, r = 256, 4
W = rng.normal(size=(d, d))/np.sqrt(d)                  # frozen pre-trained weight
dW_true = rng.normal(size=(d, r)) @ rng.normal(size=(r, d))/d   # the ideal update is low-rank
X = rng.normal(size=(512, d)); Y = X @ (W + dW_true).T
B = np.zeros((d, r)); A = rng.normal(size=(r, d))/np.sqrt(d)    # LoRA init: B = 0
losses = []
for step in range(400):
    err = X @ (W + B @ A).T - Y
    losses.append((err**2).mean())
    G = 2*err.T @ X/err.size                            # dLoss/dW_effective
    gB, gA = G @ A.T, B.T @ G
    B -= 50*gB; A -= 50*gA
print(f"trainable params: {2*d*r:,} vs full fine-tune: {d*d:,} ({2*d*r/d/d:.1%})")
print(f"loss: start {losses[0]:.4f}, end {losses[-1]:.6f}")
plot(np.log10(losses), labels=["log10 loss"])
`,
residual:String.raw`import numpy as np
rng = np.random.default_rng(0)
d, depth = 64, 50
x = rng.normal(size=d)
Ws = [rng.normal(size=(d, d))*0.5/np.sqrt(d) for _ in range(depth)]
plain, res = x.copy(), x.copy(); pn, rn = [], []
for W in Ws:
    plain = np.tanh(W @ plain)            # plain deep net: signal shrinks layer by layer
    res = res + np.tanh(W @ res)          # residual: x + F(x) keeps the signal alive
    pn.append(np.linalg.norm(plain)); rn.append(np.linalg.norm(res))
print("signal size after 50 plain layers:   ", f"{pn[-1]:.2e}")
print("signal size after 50 residual layers:", f"{rn[-1]:.2f}")
plot(np.log10(pn), np.log10(rn), labels=["plain: log10 size", "residual: log10 size"])
`,
rl:String.raw`import numpy as np
# A corridor of 7 cells; reward +1 for reaching the right end
n = 7; Q = np.zeros((n, 2)); rng = np.random.default_rng(0)   # actions: 0 = left, 1 = right
alpha, gamma, eps = 0.5, 0.9, 0.2
steps_per_episode = []
for ep in range(200):
    s, steps = 0, 0
    while s != n - 1 and steps < 200:
        explore = rng.random() < eps or Q[s, 0] == Q[s, 1]       # explore, or break ties randomly
        a = int(rng.integers(2)) if explore else int(Q[s].argmax())
        s2 = max(0, s - 1) if a == 0 else s + 1
        r = 1.0 if s2 == n - 1 else 0.0
        target = r + gamma*Q[s2].max()*(s2 != n - 1)
        Q[s, a] += alpha*(target - Q[s, a])                    # Bellman update
        s = s2; steps += 1
    steps_per_episode.append(steps)
np.set_printoptions(precision=2, suppress=True)
print("Q values per state (left, right):"); print(Q)
plot(steps_per_episode, labels=["steps to reach the goal, per episode"])
`,
pref:String.raw`import numpy as np
rng = np.random.default_rng(0)
true = np.array([0.0, 1.0, 2.0, 0.5, 3.0])   # hidden quality of 5 answers
I = rng.integers(0, 5, 600); J = rng.integers(0, 5, 600); keep = I != J; I, J = I[keep], J[keep]
sig = lambda z: 1/(1 + np.exp(-z))
Y = (rng.random(len(I)) < sig(true[I] - true[J])).astype(float)   # 1 if a human preferred I
r = np.zeros(5); losses = []
for step in range(500):                       # fit a Bradley-Terry reward model
    p = sig(r[I] - r[J])
    losses.append(-np.mean(Y*np.log(p) + (1 - Y)*np.log(1 - p)))
    g = np.bincount(I, p - Y, 5) - np.bincount(J, p - Y, 5)
    r -= 2.0*g/len(I)
print("learned reward:", (r - r[0]).round(2)); print("true reward:   ", true)
plot(losses, labels=["reward model loss"])
`,
ssm:String.raw`import numpy as np
rng = np.random.default_rng(0)
T = 80
x = rng.normal(0, 0.05, T); x[[10, 45]] = [1.0, -1.0]   # two important tokens among filler
softplus = lambda z: np.log1p(np.exp(z))
def scan(selective):
    h, ys = 0.0, []
    for t in range(T):
        delta = softplus(8*abs(x[t]) - 4) if selective else 0.15   # Mamba: step size depends on the input
        a = np.exp(-delta)                       # how much of the old state to keep
        h = a*h + (1 - a)*x[t]
        ys.append(h)
    return np.array(ys)
fixed, sel = scan(False), scan(True)
print("state just before t=45 (does it still remember the +1 from t=10?)")
print(f"  fixed decay: {fixed[44]:.3f}   selective: {sel[44]:.3f}")
print("cost per token is constant: no attention over the whole history")
plot(fixed, sel, labels=["fixed decay (classic SSM)", "selective (Mamba-style)"])
`,
moe:String.raw`import numpy as np
rng = np.random.default_rng(0)
d, n_exp, k = 16, 8, 2
Wg = rng.normal(size=(d, n_exp))                        # the router
experts = [rng.normal(size=(d, d))/np.sqrt(d) for _ in range(n_exp)]
def moe(x):
    logits = x @ Wg
    top = np.argsort(logits)[-k:]                       # pick the top-2 experts
    w = np.exp(logits[top] - logits[top].max()); w /= w.sum()
    y = sum(wi*np.tanh(experts[e] @ x) for wi, e in zip(w, top))
    return y, top
counts = np.zeros(n_exp)
for t in rng.normal(size=(1000, d)):
    _, top = moe(t); counts[top] += 1
print(f"each token runs {k} of {n_exp} experts: {k/n_exp:.0%} of the expert compute")
print("tokens routed to each expert:", counts.astype(int))
print("uneven load is why MoE training adds a load-balancing loss")
plot(counts, labels=["tokens per expert"])
`,
agent:String.raw`# A ReAct-style loop with a scripted "model" so you can see the structure.
import math
tools = {
    "calc": lambda expr: str(eval(expr, {"__builtins__": {}}, {"sqrt": math.sqrt})),
    "lookup": lambda key: {"earth-moon km": "384400", "speed of light km/s": "299792"}.get(key, "not found"),
}
def fake_model(history):
    # A real agent sends the history to an LLM and parses its Thought and Action.
    script = [("I need the distance to the Moon.", "lookup", "earth-moon km"),
              ("Now the speed of light.", "lookup", "speed of light km/s"),
              ("Divide distance by speed.", "calc", "384400/299792"),
              ("I can answer now.", "finish", None)]
    return script[len(history)]
history = []
while True:
    thought, action, arg = fake_model(history)
    print("Thought:", thought)
    if action == "finish":
        print(f"Answer: light takes about {float(history[-1]):.2f} s to reach the Moon"); break
    obs = tools[action](arg)
    print(f"Action: {action}({arg!r})\nObservation: {obs}\n")
    history.append(obs)
`,
grpo:String.raw`import numpy as np
rng = np.random.default_rng(0)
# A toy "policy" choosing between 4 ways of answering; only strategy 2 is usually right.
p_correct = np.array([0.1, 0.3, 0.8, 0.2])
logits = np.zeros(4); history = []
for step in range(300):
    probs = np.exp(logits - logits.max()); probs /= probs.sum()
    group = rng.choice(4, size=8, p=probs)                       # sample a group of 8 answers
    rewards = (rng.random(8) < p_correct[group]).astype(float)   # verifiable reward: right or wrong
    adv = (rewards - rewards.mean())/(rewards.std() + 1e-6)      # GRPO: judge each answer against its group
    grad = sum(A*((np.arange(4) == a) - probs) for a, A in zip(group, adv))
    logits += 0.2*grad/len(group)
    history.append(probs[2])
print("final strategy probabilities:", probs.round(3))
plot(history, labels=["P(the good strategy)"])
`,
sae:String.raw`import numpy as np
rng = np.random.default_rng(0)
n_feat, d = 6, 3                                  # 6 sparse features squeezed into 3 dimensions
dirs = rng.normal(size=(n_feat, d)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
F = (rng.random((4000, n_feat)) < 0.08)*rng.random((4000, n_feat))   # each feature is rarely on
X = F @ dirs                                      # what we observe: dense 3-d activations
m = 12                                            # dictionary bigger than the space
We = rng.normal(0, .3, (d, m)); be = np.zeros(m); Wd = rng.normal(0, .3, (m, d))
lam, lr, losses = 3e-3, 0.05, []
for step in range(4000):
    x = X[rng.integers(0, len(X), 256)]
    z = np.maximum(0, x @ We + be)                # sparse code
    err = z @ Wd - x
    losses.append((err**2).mean())
    gz = (err @ Wd.T*2 + lam*np.sign(z))/len(x)*(z > 0)
    Wd -= lr*(z.T @ err*2/len(x)); We -= lr*(x.T @ gz); be -= lr*gz.sum(0)
    Wd /= np.linalg.norm(Wd, axis=1, keepdims=True) + 1e-8
match = np.abs(dirs @ Wd.T).max(1)
print("how well each hidden feature was recovered (1.0 = perfect):", match.round(2))
plot(losses, labels=["reconstruction loss"])
`,
blank:String.raw`import numpy as np
# Scratchpad: try an idea from the paper here.
x = np.linspace(-3, 3, 100)
print("mean of x^2:", (x**2).mean())
plot(np.tanh(x), np.maximum(0, x)/3, labels=["tanh", "ReLU / 3"])
`};

