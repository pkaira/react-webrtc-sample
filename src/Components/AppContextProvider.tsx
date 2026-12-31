import React, { useState, useEffect, useRef } from 'react'
import { AppContext } from '../Classes/AppContext'
import { initLocalStream } from '../Classes/Helper'
import { PeerConnection } from '../Classes/PeerConnection'

import { ResolutionClass } from '../Classes/SharedEnums'
import { IMediaStream } from '../Interfaces/IMediaStream'
import { IMessageRecord } from '../Interfaces/IMessageRecord'
import IPublisher from '../Interfaces/IPublisher'
import watchRTC from "@testrtc/watchrtc-sdk"

let peerCon:PeerConnection|null = null

export const AppContextProvider = ({children}: {children: React.ReactNode}) => {
    const [myPeerId, setMyPeerId] = useState<string|undefined>(undefined)
    const [remoteResolutionClass, setRemoteResolutionClass] = 
        useState<ResolutionClass>(ResolutionClass.DYNAMIC)
    const [localMediaStreams, setLocalMediaStreams] = useState<IMediaStream[]>([])
    const [remoteMediaStreams, setRemoteMediaStreams] = useState<IMediaStream[]>([])
    const [incomingMessages, setIncomingMessages] = useState<IMessageRecord[]>([])

    const [publishers, setPublishers] = useState<IPublisher[]>([{
        index: 0,
        deviceId: '',
        streamId: crypto.randomUUID(),
        resolution: ResolutionClass.HD,
        audioEnabled: true,
        audioDeviceId: ''
    }])
    const publishersRef = useRef(publishers)

    const setPeerId = (newPeerId:string|undefined) => {
        setMyPeerId(newPeerId)
    }

    const callPeer = (peerId:string) => {
        if(peerCon)
        {
            peerCon.connectToPeer(peerId)
        }
    }

    const appendStream = (newStream:IMediaStream) => {
        setRemoteMediaStreams(streams => [...streams, newStream])
    }

    const clearRemoteStreams = () => {
        setRemoteMediaStreams([])
    }

    const removeStream = (removeId:string ='') => {
        for(let i=0; i< remoteMediaStreams.length; i++)
        {
            if(remoteMediaStreams[i].id===removeId)
            {
                remoteMediaStreams.splice(i,1);
                i--;
            }
        }
    }

    const sendDataMessage = (msg:string) => {
        if(peerCon?.rtcConn)
        {
            peerCon.sendDataChannelMessage(msg)
            addRecvDataMessage(msg,"self")
        }
    }

    const addRecvDataMessage = (msg:string, src:string) => {
        const newRecord:IMessageRecord = {
            id:crypto.randomUUID(), 
            message:msg, 
            src: src
        }
        setIncomingMessages(messages => [...messages, newRecord])
    }

    const initLocalStreams = async () => {
        const opened = await Promise.all(publishersRef.current.map(initLocalStream))
        const streams = opened.filter(stream => stream !== null)
        setLocalMediaStreams(streams)
        return streams
    }

    const addPublishers = () => {
        const newPublisher:IPublisher = {
            index: publishers.length,
            deviceId: '',
            streamId: crypto.randomUUID(),
            resolution: ResolutionClass.HD,
            audioEnabled: false
        }
        setPublishers([...publishers, newPublisher])
    }

    const removePublishers = () => {
        setPublishers(current => current.slice(0, -1))
    }

    const updatePublishers = (update:(current:IPublisher[]) => IPublisher[]) => {
        setPublishers(update)
    }

    const changeRemoteResolutionClass = (newResolution:ResolutionClass) => {
        setRemoteResolutionClass(newResolution)
    }

    watchRTC.init({
        rtcApiKey: "7cff4ad8-9c0b-4b27-9e4f-86be854c87c0",
    })

    useEffect(()=>{
        publishersRef.current = publishers
        if(!peerCon)
        {
            peerCon = new PeerConnection({
                appendStream:appendStream,
                clearRemoteStreams:clearRemoteStreams,
                setPeerId:setPeerId,
                initLocalStreams: initLocalStreams,
                recvMessage: addRecvDataMessage
            })
        }
    }) 
    
    return (
        <AppContext.Provider value={{
            myPeerId,
            remoteResolutionClass,
            remoteMediaStreams,
            localMediaStreams,
            publishers,
            incomingMessages,
            changeRemoteResolutionClass,
            appendStream,
            removeStream,
            addPublishers,
            removePublishers,
            initLocalStreams,
            setPeerId,
            callPeer,
            sendDataMessage,
            addRecvDataMessage,
            updatePublishers
        }}>{children}
        </AppContext.Provider>
    )
}